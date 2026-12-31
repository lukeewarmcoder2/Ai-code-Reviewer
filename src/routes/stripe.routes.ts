import { Router, Request, Response } from "express";
import Stripe from "stripe";
import { z } from "zod";
import { getDb } from "../db/index.js";
import { users } from "../db/schema.js";
import { eq } from "drizzle-orm";

// ─── Validation ──────────────────────────────────────────────────────────────

const CheckoutBodySchema = z.object({
    userId: z.string().trim().min(1, "userId is required.").max(200),
});

// ─── Stripe client (lazy) ────────────────────────────────────────────────────

let _stripe: Stripe | null = null;

function getStripe(): Stripe | null {
    const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
    if (!secretKey) return null;
    if (!_stripe) {
        _stripe = new Stripe(secretKey, {
            apiVersion: "2026-02-25.clover",
        });
    }
    return _stripe;
}

// ─── Router ──────────────────────────────────────────────────────────────────

export const stripeRouter = Router();

// POST /checkout — create a Stripe Checkout Session for PRO subscription
stripeRouter.post("/checkout", async (req: Request, res: Response): Promise<void> => {
    const parsed = CheckoutBodySchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({
            success: false,
            error: { code: "MISSING_USER_ID", message: "userId is required." },
        });
        return;
    }

    const stripe = getStripe();
    const priceId = process.env.STRIPE_PRO_PRICE_ID?.trim();
    if (!stripe || !priceId) {
        res.status(503).json({
            success: false,
            error: { code: "STRIPE_NOT_CONFIGURED", message: "Billing is temporarily unavailable." },
        });
        return;
    }

    const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/+$/, "");

    try {
        const session = await stripe.checkout.sessions.create({
            mode: "subscription",
            payment_method_types: ["card"],
            line_items: [{ price: priceId, quantity: 1 }],
            client_reference_id: parsed.data.userId,
            success_url: `${frontendUrl}/success?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${frontendUrl}/cancel`,
        });

        res.status(200).json({ success: true, url: session.url });
    } catch (err) {
        process.stderr.write(
            JSON.stringify({
                event: "stripe_checkout_error",
                message: err instanceof Error ? err.message : String(err),
                timestamp: new Date().toISOString(),
            }) + "\n"
        );
        res.status(502).json({
            success: false,
            error: { code: "STRIPE_ERROR", message: "Unable to start checkout session." },
        });
    }
});

// POST /webhook — handle Stripe webhook events
stripeRouter.post("/webhook", async (req: Request, res: Response): Promise<void> => {
    const stripe = getStripe();
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    if (!stripe || !webhookSecret) {
        res.status(503).json({ error: "Stripe webhook is not configured." });
        return;
    }

    const sig = req.headers["stripe-signature"];
    if (typeof sig !== "string" || !Buffer.isBuffer(req.body)) {
        res.status(400).json({ error: "Missing webhook signature or raw payload." });
        return;
    }

    let event: Stripe.Event;
    try {
        event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch {
        res.status(400).json({ error: "Webhook signature verification failed." });
        return;
    }

    try {
        const db = getDb();

        switch (event.type) {
            case "checkout.session.completed": {
                const session = event.data.object as Stripe.Checkout.Session;
                const userId = session.client_reference_id;
                if (session.mode === "subscription" && userId) {
                    const customerId = typeof session.customer === "string" ? session.customer : null;
                    const subscriptionId = typeof session.subscription === "string" ? session.subscription : null;
                    db.update(users)
                        .set({
                            plan: "PRO",
                            stripeCustomerId: customerId,
                            stripeSubscriptionId: subscriptionId,
                        })
                        .where(eq(users.id, userId))
                        .run();
                }
                break;
            }
            case "customer.subscription.updated": {
                const subscription = event.data.object as Stripe.Subscription;
                const customerId = typeof subscription.customer === "string" ? subscription.customer : null;
                if (customerId) {
                    if (subscription.status === "active" || subscription.status === "trialing") {
                        db.update(users)
                            .set({ plan: "PRO", stripeSubscriptionId: subscription.id })
                            .where(eq(users.stripeCustomerId, customerId))
                            .run();
                    } else if (
                        subscription.status === "canceled" ||
                        subscription.status === "unpaid" ||
                        subscription.status === "incomplete_expired"
                    ) {
                        db.update(users)
                            .set({ plan: "FREE", stripeSubscriptionId: null })
                            .where(eq(users.stripeCustomerId, customerId))
                            .run();
                    }
                }
                break;
            }
            case "customer.subscription.deleted": {
                const subscription = event.data.object as Stripe.Subscription;
                const customerId = typeof subscription.customer === "string" ? subscription.customer : null;
                if (customerId) {
                    db.update(users)
                        .set({ plan: "FREE", stripeSubscriptionId: null })
                        .where(eq(users.stripeCustomerId, customerId))
                        .run();
                }
                break;
            }
            case "invoice.payment_failed": {
                const invoice = event.data.object as Stripe.Invoice;
                process.stderr.write(
                    JSON.stringify({
                        event: "stripe_payment_failed",
                        invoiceId: invoice.id,
                        timestamp: new Date().toISOString(),
                    }) + "\n"
                );
                break;
            }
        }

        res.status(200).json({ received: true });
    } catch (err) {
        process.stderr.write(
            JSON.stringify({
                event: "stripe_webhook_db_error",
                eventType: event.type,
                message: err instanceof Error ? err.message : String(err),
                timestamp: new Date().toISOString(),
            }) + "\n"
        );
        res.status(500).json({ error: "Failed to process webhook event." });
    }
});
