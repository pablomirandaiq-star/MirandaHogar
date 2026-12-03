"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useTransition } from "react";

import { Input, Label, Select } from "@/components/ui/input";
import {
  PERIOD_PRESETS,
  periodLabel,
  type PeriodPreset,
} from "@/lib/periods";

export function PeriodFilter({
  showSellerFilter = false,
  showAppointmentKindFilter = false,
  sellers = [],
}: {
  showSellerFilter?: boolean;
  showAppointmentKindFilter?: boolean;
  sellers?: Array<{ id: string; full_name: string }>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const preset = (searchParams.get("periodo") ?? "ultimos_30") as PeriodPreset;

  function update(next: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(next).forEach(([key, value]) => {
      if (!value) params.delete(key);
      else params.set(key, value);
    });
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  return (
    <div className="grid gap-3 rounded-2xl border border-border bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <Label htmlFor="periodo">Período</Label>
        <Select
          id="periodo"
          value={preset}
          disabled={pending}
          onChange={(event) =>
            update({
              periodo: event.target.value,
              desde: null,
              hasta: null,
              mes:
                event.target.value === "mes"
                  ? (searchParams.get("mes") ?? new Date().toISOString().slice(0, 7))
                  : null,
            })
          }
        >
          {PERIOD_PRESETS.map((item) => (
            <option key={item} value={item}>
              {periodLabel(item)}
            </option>
          ))}
        </Select>
      </div>

      {preset === "mes" ? (
        <div>
          <Label htmlFor="mes">Mes</Label>
          <Input
            id="mes"
            type="month"
            value={searchParams.get("mes") ?? ""}
            disabled={pending}
            onChange={(event) => update({ mes: event.target.value, periodo: "mes" })}
          />
        </div>
      ) : null}

      {preset === "rango" ? (
        <>
          <div>
            <Label htmlFor="desde">Desde</Label>
            <Input
              id="desde"
              type="date"
              value={searchParams.get("desde") ?? ""}
              disabled={pending}
              onChange={(event) =>
                update({ desde: event.target.value, periodo: "rango" })
              }
            />
          </div>
          <div>
            <Label htmlFor="hasta">Hasta</Label>
            <Input
              id="hasta"
              type="date"
              value={searchParams.get("hasta") ?? ""}
              disabled={pending}
              onChange={(event) =>
                update({ hasta: event.target.value, periodo: "rango" })
              }
            />
          </div>
        </>
      ) : null}

      {showAppointmentKindFilter ? (
        <div>
          <Label htmlFor="tipo">Tipo de cita</Label>
          <Select
            id="tipo"
            value={searchParams.get("tipo") ?? ""}
            disabled={pending}
            onChange={(event) => update({ tipo: event.target.value || null })}
          >
            <option value="">Todas</option>
            <option value="entrevista">Entrevista</option>
            <option value="instalacion">Instalación</option>
          </Select>
        </div>
      ) : null}

      {showSellerFilter ? (
        <div>
          <Label htmlFor="vendedor">Vendedor</Label>
          <Select
            id="vendedor"
            value={searchParams.get("vendedor") ?? ""}
            disabled={pending}
            onChange={(event) =>
              update({ vendedor: event.target.value || null })
            }
          >
            <option value="">Todos</option>
            {sellers.map((seller) => (
              <option key={seller.id} value={seller.id}>
                {seller.full_name}
              </option>
            ))}
          </Select>
        </div>
      ) : null}
    </div>
  );
}
