"use client";

import { formatEffluentScopeLabel } from "@/lib/budgets/survey-schema";
import {
  formatBudgetNumber,
  formatDate,
  formatMoney,
} from "@/lib/format";

export type BudgetQuoteSheetData = {
  number: number;
  client_name: string;
  client_phone: string | null;
  client_zone: string | null;
  people_count: number | null;
  effluent_scope: string | null;
  created_at: string;
  valid_until: string | null;
  notes: string | null;
  discount: number;
  additional_cost: number;
  additional_cost_notes: string | null;
  total: number;
  seller_name: string;
  items: Array<{
    description: string;
    quantity: number;
    unit_price: number;
    subtotal: number;
  }>;
};

/** Ancho de exportación (~A4 a 96dpi) para un JPG nítido en móvil. */
export const QUOTE_SHEET_WIDTH_PX = 794;

export function BudgetQuoteSheet({
  data,
  logoSrc,
}: {
  data: BudgetQuoteSheetData;
  logoSrc: string;
}) {
  const itemsTotal = data.items.reduce((sum, item) => sum + item.subtotal, 0);
  const alcance = formatEffluentScopeLabel(data.effluent_scope);

  return (
    <div
      data-budget-quote-sheet
      style={{
        width: QUOTE_SHEET_WIDTH_PX,
        background: "#ffffff",
        color: "#0f172a",
        fontFamily:
          'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          height: 8,
          background: "linear-gradient(90deg, #38bdf8 0%, #8b5cf6 100%)",
        }}
      />

      <div style={{ padding: "28px 36px 20px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 24,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoSrc}
              alt="Miranda Hogar"
              width={168}
              height={64}
              style={{
                width: 168,
                height: "auto",
                objectFit: "contain",
                display: "block",
              }}
            />
          </div>
          <div style={{ textAlign: "right" }}>
            <div
              style={{
                fontSize: 11,
                letterSpacing: "0.16em",
                textTransform: "uppercase",
                color: "#64748b",
                fontWeight: 600,
              }}
            >
              Presupuesto
            </div>
            <div
              style={{
                marginTop: 4,
                fontSize: 26,
                fontWeight: 700,
                color: "#0284c7",
                letterSpacing: "-0.02em",
              }}
            >
              {formatBudgetNumber(data.number)}
            </div>
            <div style={{ marginTop: 8, fontSize: 12, color: "#64748b" }}>
              Fecha: {formatDate(data.created_at)}
              {data.valid_until
                ? ` · Válido hasta ${formatDate(data.valid_until)}`
                : ""}
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: 22,
            padding: "16px 18px",
            borderRadius: 14,
            background: "#f8fbff",
            border: "1px solid #e2e8f0",
          }}
        >
          <div
            style={{
              fontSize: 11,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "#64748b",
              fontWeight: 600,
              marginBottom: 8,
            }}
          >
            Cliente
          </div>
          <div style={{ fontSize: 18, fontWeight: 700 }}>{data.client_name}</div>
          <div
            style={{
              marginTop: 8,
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 8,
              fontSize: 13,
              color: "#334155",
            }}
          >
            {data.client_phone ? (
              <div>
                <span style={{ color: "#64748b" }}>Teléfono: </span>
                {data.client_phone}
              </div>
            ) : null}
            {data.client_zone ? (
              <div>
                <span style={{ color: "#64748b" }}>Localidad: </span>
                {data.client_zone}
              </div>
            ) : null}
            {data.people_count != null && data.people_count > 0 ? (
              <div>
                <span style={{ color: "#64748b" }}>Personas: </span>
                {data.people_count}
              </div>
            ) : null}
            {alcance ? (
              <div>
                <span style={{ color: "#64748b" }}>Alcance: </span>
                {alcance}
              </div>
            ) : null}
          </div>
        </div>

        <table
          style={{
            width: "100%",
            marginTop: 22,
            borderCollapse: "collapse",
            fontSize: 13,
          }}
        >
          <thead>
            <tr>
              {["Detalle", "Cant.", "P. unitario", "Subtotal"].map(
                (label, index) => (
                  <th
                    key={label}
                    style={{
                      textAlign: index === 0 ? "left" : "right",
                      padding: "10px 8px",
                      borderBottom: "2px solid #0ea5e9",
                      color: "#0369a1",
                      fontSize: 11,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                    }}
                  >
                    {label}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {data.items.map((item, index) => (
              <tr
                key={`${item.description}-${index}`}
                style={{
                  background: index % 2 === 0 ? "#ffffff" : "#f8fbff",
                }}
              >
                <td
                  style={{
                    padding: "12px 8px",
                    borderBottom: "1px solid #e2e8f0",
                    fontWeight: 500,
                  }}
                >
                  {item.description}
                </td>
                <td
                  style={{
                    padding: "12px 8px",
                    borderBottom: "1px solid #e2e8f0",
                    textAlign: "right",
                    color: "#475569",
                  }}
                >
                  {item.quantity}
                </td>
                <td
                  style={{
                    padding: "12px 8px",
                    borderBottom: "1px solid #e2e8f0",
                    textAlign: "right",
                    color: "#475569",
                  }}
                >
                  {formatMoney(item.unit_price)}
                </td>
                <td
                  style={{
                    padding: "12px 8px",
                    borderBottom: "1px solid #e2e8f0",
                    textAlign: "right",
                    fontWeight: 600,
                  }}
                >
                  {formatMoney(item.subtotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div
          style={{
            marginTop: 18,
            display: "flex",
            justifyContent: "flex-end",
          }}
        >
          <div style={{ width: 280, fontSize: 13 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "6px 0",
                color: "#475569",
              }}
            >
              <span>Subtotal</span>
              <span>{formatMoney(itemsTotal)}</span>
            </div>
            {data.discount > 0 ? (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "6px 0",
                  color: "#475569",
                }}
              >
                <span>Descuento</span>
                <span>-{formatMoney(data.discount)}</span>
              </div>
            ) : null}
            {data.additional_cost > 0 ? (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "6px 0",
                  color: "#475569",
                }}
              >
                <span>Adicionales</span>
                <span>{formatMoney(data.additional_cost)}</span>
              </div>
            ) : null}
            {data.additional_cost_notes?.trim() ? (
              <div
                style={{
                  fontSize: 11,
                  color: "#64748b",
                  marginBottom: 4,
                  textAlign: "right",
                }}
              >
                {data.additional_cost_notes.trim()}
              </div>
            ) : null}
            <div
              style={{
                marginTop: 8,
                padding: "12px 14px",
                borderRadius: 12,
                background: "linear-gradient(90deg, #38bdf8 0%, #8b5cf6 100%)",
                color: "#ffffff",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontWeight: 700,
                fontSize: 16,
              }}
            >
              <span>Total</span>
              <span>{formatMoney(data.total)}</span>
            </div>
          </div>
        </div>

        {data.notes?.trim() ? (
          <div style={{ marginTop: 22 }}>
            <div
              style={{
                fontSize: 11,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: "#64748b",
                fontWeight: 600,
                marginBottom: 6,
              }}
            >
              Observaciones
            </div>
            <div
              style={{
                fontSize: 13,
                color: "#334155",
                whiteSpace: "pre-wrap",
                lineHeight: 1.5,
              }}
            >
              {data.notes.trim()}
            </div>
          </div>
        ) : null}
      </div>

      <div
        style={{
          marginTop: 8,
          padding: "16px 36px 22px",
          borderTop: "1px solid #e2e8f0",
          background: "#f8fbff",
          display: "flex",
          justifyContent: "space-between",
          gap: 16,
          fontSize: 12,
          color: "#64748b",
        }}
      >
        <div>
          <div style={{ fontWeight: 600, color: "#0f172a" }}>Miranda Hogar</div>
          <div>Soluciones para el hogar</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div>
            Asesor: <span style={{ color: "#0f172a" }}>{data.seller_name}</span>
          </div>
          <div style={{ marginTop: 2 }}>Gracias por confiar en nosotros</div>
        </div>
      </div>
    </div>
  );
}
