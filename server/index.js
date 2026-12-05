import dotenv from "dotenv";
import { readFileSync } from "node:fs";
import express from "express";
import Stripe from "stripe";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";

dotenv.config({ path: ".env.local" });
dotenv.config();

const { STRIPE_SECRET_KEY, CLIENT_URL = "http://localhost:5173", PORT = 4242 } = process.env;
if (!STRIPE_SECRET_KEY) throw new Error("Falta STRIPE_SECRET_KEY en .env.local");

const stripe = new Stripe(STRIPE_SECRET_KEY);
const keyPath = process.env.FIREBASE_SERVICE_ACCOUNT || "./serviceAccountKey.json";
initializeApp({ credential: cert(JSON.parse(readFileSync(keyPath, "utf8"))) });
const db = getFirestore();
const auth = getAuth();

const app = express();
app.use(express.json());

async function requireUser(req, res, next) {
  try {
    const token = (req.headers.authorization || "").replace("Bearer ", "");
    req.user = await auth.verifyIdToken(token);
    next();
  } catch {
    res.status(401).json({ error: "No autenticado" });
  }
}

app.post("/api/create-checkout-session", requireUser, async (req, res) => {
  try {
    const { orderId } = req.body;
    const orderRef = db.collection("orders").doc(orderId);
    const order = (await orderRef.get()).data();
    if (!order || order.userId !== req.user.uid || order.paymentStatus !== "pendiente") {
      return res.status(400).json({ error: "Pedido no válido" });
    }

    const line_items = [];
    for (const item of order.items) {
      const snap = await db.collection("products").doc(item.id).get();
      if (!snap.exists) return res.status(400).json({ error: `Producto no encontrado: ${item.name}` });
      const p = snap.data();
      if ((p.stock ?? 0) < item.quantity) {
        return res.status(400).json({ error: `Sin stock suficiente: ${p.name}` });
      }
      line_items.push({
        quantity: item.quantity,
        price_data: {
          currency: "eur",
          unit_amount: Math.round(p.price * 100),
          product_data: { name: p.name },
        },
      });
    }

    const subtotal = line_items.reduce((s, l) => s + l.price_data.unit_amount * l.quantity, 0);
    if (subtotal <= 5000) {
      line_items.push({
        quantity: 1,
        price_data: { currency: "eur", unit_amount: 399, product_data: { name: "Envío" } },
      });
    }

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items,
      customer_email: req.user.email,
      client_reference_id: orderId,
      success_url: `${CLIENT_URL}/order-success?orderId=${orderId}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${CLIENT_URL}/checkout?canceled=true`,
    });

    await orderRef.update({ stripeSessionId: session.id });
    res.json({ url: session.url });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/verify-session", requireUser, async (req, res) => {
  try {
    const session = await stripe.checkout.sessions.retrieve(String(req.query.session_id));
    const orderRef = db.collection("orders").doc(session.client_reference_id);

    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(orderRef);
      const order = snap.data();
      if (!order || order.userId !== req.user.uid || order.stripeSessionId !== session.id) {
        return { ok: false };
      }
      if (session.payment_status !== "paid") return { ok: false };

      if (order.paymentStatus !== "aceptado") {
        const products = await Promise.all(
          order.items.map((i) => tx.get(db.collection("products").doc(i.id)))
        );
        products.forEach((ps, idx) => {
          if (!ps.exists) return;
          const stock = Math.max(0, (ps.data().stock ?? 0) - order.items[idx].quantity);
          tx.update(ps.ref, { stock, updatedAt: FieldValue.serverTimestamp() });
        });
        tx.update(orderRef, { paymentStatus: "aceptado", status: "pendiente" });
      }
      return { ok: true, total: order.total, method: order.paymentMethod };
    });

    res.json(result);
  } catch (e) {
    console.error(e);
    res.status(500).json({ ok: false });
  }
});

app.listen(PORT, async () => {
  console.log(`Servidor Stripe en http://localhost:${PORT}`);
  console.log("Clave leida:", STRIPE_SECRET_KEY.slice(0, 12), "...", STRIPE_SECRET_KEY.slice(-4), "longitud", STRIPE_SECRET_KEY.length);
  try {
    await stripe.balance.retrieve();
    console.log("COMPROBACION STRIPE: OK");
  } catch (e) {
    console.log("COMPROBACION STRIPE: FALLA ->", e.message);
  }
  try {
    await db.collection("products").limit(1).get();
    console.log("COMPROBACION FIRESTORE: OK");
  } catch (e) {
    console.log("COMPROBACION FIRESTORE: FALLA ->", e.message);
  }
});
