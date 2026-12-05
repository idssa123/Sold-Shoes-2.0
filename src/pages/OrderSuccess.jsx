import { useEffect, useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

const fmt = (n) =>
  new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(Number(n));

const METHOD_LABEL = {
  stripe: "Stripe",
  card: "Tarjeta bancaria",
  bizum: "Bizum",
};

const METHOD_ICON = {
  stripe: "⚡",
  card: "💳",
  bizum: "📱",
};

export default function OrderSuccess() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { clearCart } = useCart();
  const [show, setShow] = useState(false);
  const sessionId = params.get("session_id");
  // Si venimos de Stripe, hay que verificar el pago en el servidor antes de mostrar el éxito
  const [verified, setVerified] = useState(sessionId ? null : true);
  const [info, setInfo] = useState(null);

  const orderId = params.get("orderId") || "";
  const total   = info?.total  ?? params.get("total")  ?? "0";
  const method  = info?.method ?? params.get("method") ?? "card";

  useEffect(() => {
    if (!sessionId || !user) return;
    (async () => {
      try {
        const res = await fetch(`/api/verify-session?session_id=${sessionId}`, {
          headers: { Authorization: `Bearer ${await user.getIdToken()}` },
        });
        const data = await res.json();
        if (data.ok) { setInfo(data); clearCart(); setVerified(true); }
        else setVerified(false);
      } catch { setVerified(false); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, user]);

  // Animación de entrada
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 100);
    return () => clearTimeout(t);
  }, []);

  // Si no hay orderId redirige al inicio
  useEffect(() => {
    if (!orderId) navigate("/", { replace: true });
  }, [orderId, navigate]);

  if (!orderId) return null;
  if (verified === null) return <p className="py-24 text-center" style={{ color: "var(--text-muted)" }}>Verificando pago…</p>;
  if (verified === false) return (
    <div className="py-24 text-center">
      <p className="mb-4" style={{ color: "var(--text)" }}>No hemos podido confirmar el pago.</p>
      <Link to="/orders" className="btn-primary">Ver mis pedidos</Link>
    </div>
  );

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-16"
      style={{ background: "var(--bg)" }}>
      <div
        className="w-full max-w-lg text-center"
        style={{
          opacity: show ? 1 : 0,
          transform: show ? "translateY(0)" : "translateY(24px)",
          transition: "all 0.5s ease",
        }}
      >
        {/* Icono animado */}
        <div className="flex justify-center mb-6">
          <div
            className="flex h-24 w-24 items-center justify-center rounded-full text-5xl"
            style={{
              background: "rgba(34,197,94,0.12)",
              border: "3px solid #22c55e",
              animation: show ? "pop 0.4s ease" : "none",
            }}
          >
            ✅
          </div>
        </div>

        {/* Título */}
        <h1 className="text-3xl font-black mb-2" style={{ color: "var(--text)" }}>
          ¡PAGO COMPLETADO!
        </h1>
        <p className="text-sm mb-8" style={{ color: "var(--text-muted)" }}>
          Tu pedido ha sido procesado correctamente.
        </p>

        {/* Tarjeta resumen */}
        <div className="card p-6 mb-6 text-left space-y-4">

          {/* Nº pedido */}
          <div className="flex items-center justify-between pb-4"
            style={{ borderBottom: "1px solid var(--border)" }}>
            <span className="text-xs font-semibold uppercase tracking-widest"
              style={{ color: "var(--text-muted)" }}>Nº de pedido</span>
            <span className="font-mono font-bold text-sm"
              style={{ color: "var(--text)" }}>
              #{orderId.slice(-8).toUpperCase()}
            </span>
          </div>

          {/* Total */}
          <div className="flex items-center justify-between pb-4"
            style={{ borderBottom: "1px solid var(--border)" }}>
            <span className="text-xs font-semibold uppercase tracking-widest"
              style={{ color: "var(--text-muted)" }}>Total pagado</span>
            <span className="font-bold text-lg" style={{ color: "var(--red)" }}>
              {fmt(total)}
            </span>
          </div>

          {/* Método */}
          <div className="flex items-center justify-between pb-4"
            style={{ borderBottom: "1px solid var(--border)" }}>
            <span className="text-xs font-semibold uppercase tracking-widest"
              style={{ color: "var(--text-muted)" }}>Método de pago</span>
            <span className="flex items-center gap-1.5 text-sm font-medium"
              style={{ color: "var(--text)" }}>
              {METHOD_ICON[method]} {METHOD_LABEL[method] || method}
            </span>
          </div>

          {/* Email confirmación */}
          {user?.email && (
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-widest"
                style={{ color: "var(--text-muted)" }}>Confirmación enviada a</span>
              <span className="text-sm" style={{ color: "var(--text)" }}>
                {user.email}
              </span>
            </div>
          )}
        </div>

        {/* Mensaje envío */}
        <div className="rounded-lg p-3 mb-6 text-sm flex items-center gap-2"
          style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)", color: "#22c55e" }}>
          📦 Tu pedido se preparará en 24–48h y recibirás un email con el seguimiento.
        </div>

        {/* Botones */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link to="/orders" className="btn-primary px-8 py-2.5">
            Ver mis pedidos
          </Link>
          <Link to="/products" className="btn-outline px-8 py-2.5">
            Seguir comprando
          </Link>
        </div>
      </div>

      <style>{`
        @keyframes pop {
          0%   { transform: scale(0.5); opacity: 0; }
          70%  { transform: scale(1.15); }
          100% { transform: scale(1);   opacity: 1; }
        }
      `}</style>
    </div>
  );
}
