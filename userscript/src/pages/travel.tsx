import { Car, LoaderCircle, Plane, PlaneTakeoff } from "lucide-react";
import { useMemo, useState } from "react";
import { RunLog } from "@/components/run-log";
import { StartRunButton } from "@/components/start-run-button";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CITIES, cityName } from "@/popmundo/travel/cities";
import {
  FLIGHT_HOURS,
  JET_OPTIONS,
  type JetOption,
  MAX_SPECIAL_OPTIONS,
  parseVehicles,
  TRAVEL_ID,
  type TravelState,
  travelTask,
  type Vehicle,
} from "@/popmundo/travel/travel-task";
import { gamePageUrl, loadPage } from "@/popmundo/utils";

const selectClass =
  "h-9 w-full rounded-md border bg-transparent px-2 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30";

const SORTED_CITIES = [...CITIES].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

function CitySelect({
  label,
  value,
  onChange,
  emptyLabel,
}: {
  label: string;
  value: number | null;
  onChange(id: number | null): void;
  emptyLabel: string;
}) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      <select
        className={selectClass}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)}
      >
        <option value="">{emptyLabel}</option>
        {SORTED_CITIES.map((city) => (
          <option key={city.id} value={city.id}>
            {city.name}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Próximos 30 dias, no formato dos valores do select do jogo (`AAAA-MM-DD`). */
function nextDays(): { value: string; label: string }[] {
  const days = [];
  const today = new Date();
  for (let offset = 0; offset < 30; offset++) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    const value = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    days.push({ value, label: value.split("-").reverse().join("/") });
  }
  return days;
}

function JetTab({ to }: { to: number }) {
  const [options, setOptions] = useState<JetOption[]>([]);
  const specials = options.filter((option) => JET_OPTIONS[option].special).length;
  const toggle = (option: JetOption) =>
    setOptions((current) => (current.includes(option) ? current.filter((item) => item !== option) : [...current, option]));
  const state: TravelState = { request: { mode: "jet", to, options } };

  return (
    <div className="space-y-3">
      <p className="text-muted-foreground">
        Sai da cidade atual em menos de uma hora. Só para personagem VIP. O jogo pede duas opções especiais.
      </p>
      <div className="space-y-2">
        {(Object.keys(JET_OPTIONS) as JetOption[]).map((option) => {
          const { label, special } = JET_OPTIONS[option];
          const checked = options.includes(option);
          const blocked = special && !checked && specials >= MAX_SPECIAL_OPTIONS;
          return (
            <label key={option} className={`flex items-center gap-2 ${blocked ? "opacity-50" : ""}`}>
              <input type="checkbox" checked={checked} disabled={blocked} onChange={() => toggle(option)} />
              {label}
              {special && <span className="text-xs text-muted-foreground">(especial)</span>}
            </label>
          );
        })}
      </div>
      <StartRunButton definition={travelTask} initialState={state}>
        Fretar jato para {cityName(to)}
      </StartRunButton>
    </div>
  );
}

function FlightTab({ to }: { to: number }) {
  const days = useMemo(nextDays, []);
  const [from, setFrom] = useState<number | null>(null);
  const [day, setDay] = useState(days[0].value);
  const [hour, setHour] = useState(FLIGHT_HOURS[0]);
  const state: TravelState = { request: { mode: "flight", from, to, day, hour } };

  return (
    <div className="space-y-3">
      <CitySelect label="Partida" value={from} onChange={setFrom} emptyLabel="Cidade atual" />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label>Dia</Label>
          <select className={selectClass} value={day} onChange={(event) => setDay(event.target.value)}>
            {days.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label>Hora (horário do jogo)</Label>
          <select className={selectClass} value={hour} onChange={(event) => setHour(event.target.value)}>
            {FLIGHT_HOURS.map((item) => (
              <option key={item} value={item}>
                {item.slice(0, 5)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {from === to ? (
        <p className="text-destructive">A partida e o destino são a mesma cidade.</p>
      ) : (
        <StartRunButton definition={travelTask} initialState={state}>
          Comprar passagem para {cityName(to)}
        </StartRunButton>
      )}
    </div>
  );
}

function VehicleTab({ to }: { to: number }) {
  const [vehicles, setVehicles] = useState<{ to: number; list: Vehicle[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Só com clique: a página lista os veículos que o personagem pode usar para esse destino.
  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const page = await loadPage(gamePageUrl(`/World/Popmundo.aspx/City/RoadTrip/${to}`));
      const list = parseVehicles(page.doc);
      setVehicles({ to, list });
      if (!list.length) setError(`Nenhum veículo disponível para ${cityName(to)} (ou você já está lá).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const list = vehicles?.to === to ? vehicles.list : null;
  return (
    <div className="space-y-3">
      <p className="text-muted-foreground">Veículo pessoal ou da banda que esteja na cidade. A viagem começa na hora.</p>
      <Button size="sm" variant="outline" disabled={loading} onClick={() => void load()}>
        {loading ? <LoaderCircle className="animate-spin" /> : <Car />} Ver veículos para {cityName(to)}
      </Button>
      {error && <p className="text-destructive">{error}</p>}
      {list && list.length > 0 && (
        <ul className="space-y-2">
          {list.map((vehicle) => (
            <li key={vehicle.button} className="space-y-2 rounded-md border p-3">
              <p className="font-medium">
                {vehicle.name}
                {vehicle.hours && <span className="font-normal text-muted-foreground"> · cerca de {vehicle.hours} h</span>}
              </p>
              <StartRunButton
                definition={travelTask}
                initialState={{ request: { mode: "vehicle", to, vehicleButton: vehicle.button, vehicleName: vehicle.name } }}
              >
                Pé na estrada
              </StartRunButton>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function TravelPage() {
  const [to, setTo] = useState<number | null>(null);

  return (
    <div className="space-y-4 text-sm">
      <p className="text-muted-foreground">
        Compra a viagem em segundo plano, sem confirmação. Cidade, dia e hora têm que existir exatamente no jogo; se algo
        não casar, nada é comprado.
      </p>
      <CitySelect label="Destino" value={to} onChange={setTo} emptyLabel="Escolha o destino" />

      {to !== null && (
        <Tabs defaultValue="jet" className="gap-3">
          <TabsList>
            <TabsTrigger value="jet">
              <PlaneTakeoff /> Jato VIP
            </TabsTrigger>
            <TabsTrigger value="flight">
              <Plane /> Voo padrão
            </TabsTrigger>
            <TabsTrigger value="vehicle">
              <Car /> Outros veículos
            </TabsTrigger>
          </TabsList>
          <TabsContent value="jet">
            <JetTab to={to} />
          </TabsContent>
          <TabsContent value="flight">
            <FlightTab to={to} />
          </TabsContent>
          <TabsContent value="vehicle">
            <VehicleTab to={to} />
          </TabsContent>
        </Tabs>
      )}

      <RunLog moduleId={TRAVEL_ID} />
    </div>
  );
}
