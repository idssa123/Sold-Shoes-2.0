import { useState } from "react";
import { Link } from "react-router-dom";

export default function Carousel({ items = [] }) {
    const [start, setStart] = useState(0);
    const VISIBLE = 4;

    if (items.length === 0) return null;

    const maxStart = Math.max(0, items.length - VISIBLE);
    const canPrev = start > 0;
    const canNext = start < maxStart;

    const handlePrev = () => setStart((s) => Math.max(0, s - 1));
    const handleNext = () => setStart((s) => Math.min(maxStart, s + 1));

    const visibleItems = items.slice(start, start + VISIBLE);

    return (
        <div className="card p-4" style={{ borderRadius: 6 }}>
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold display" style={{ color: "var(--tx)" }}>Productos destacados</h3>
                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={handlePrev}
                        disabled={!canPrev}
                        className="h-8 w-8 rounded flex items-center justify-center transition-all"
                        style={{
                            border: "1px solid var(--bdr2)",
                            background: "var(--bg3)",
                            color: "var(--tx)",
                            opacity: canPrev ? 1 : 0.35,
                            cursor: canPrev ? "pointer" : "not-allowed",
                        }}
                        aria-label="Anterior"
                    >
                        ←
                    </button>
                    <button
                        type="button"
                        onClick={handleNext}
                        disabled={!canNext}
                        className="h-8 w-8 rounded flex items-center justify-center transition-all"
                        style={{
                            border: "1px solid var(--bdr2)",
                            background: "var(--bg3)",
                            color: "var(--tx)",
                            opacity: canNext ? 1 : 0.35,
                            cursor: canNext ? "pointer" : "not-allowed",
                        }}
                        aria-label="Siguiente"
                    >
                        →
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {visibleItems.map((item) => (
                    <Link
                        key={item.id}
                        to={`/products/${item.id}`}
                        className="card card-h overflow-hidden flex flex-col"
                        style={{ borderRadius: 4 }}
                    >
                        <div className="relative overflow-hidden" style={{ paddingBottom: "80%", background: "var(--bg3)" }}>
                            <img
                                src={item.image}
                                alt={item.name}
                                className="absolute inset-0 w-full h-full object-cover"
                                loading="lazy"
                                onError={(e) => { e.target.onerror = null; e.target.src = '/placeholder.svg'; }}
                            />
                        </div>
                        <div className="p-3">
                            <div className="mb-1.5 px-2 py-1.5 rounded"
                                style={{ border: "1px solid var(--bdr2)", background: "var(--bg3)" }}>
                                <p className="text-xs font-bold truncate" style={{ color: "var(--tx)" }}>{item.name}</p>
                            </div>
                            <div className="mb-2.5 px-2 py-1 rounded"
                                style={{ border: "1px solid var(--bdr)", background: "transparent" }}>
                                <p className="text-xs truncate" style={{ color: "var(--tx2)" }}>{item.brand}</p>
                            </div>
                            <div className="px-2 py-1.5 rounded"
                                style={{ border: "1px solid var(--bdr2)", background: "var(--bg3)" }}>
                                <span className="text-sm font-bold" style={{ color: "var(--tx)" }}>{item.price}€</span>
                            </div>
                        </div>
                    </Link>
                ))}
            </div>
        </div>
    );
}
