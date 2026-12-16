import { ITEMS, type SceneData, type Status } from "./levels";

const FOOD = ["🍕", "🍔", "🍝"];

type Props = {
  data: SceneData;
  status: Status | null;
  served: boolean;
  failed: boolean;
};

// Only transform and opacity are animated, so phones can do it on the GPU.
export default function RestaurantScene({ data, status, served, failed }: Props) {
  const ok = status === "success";
  const mood = failed ? "😠" : served ? "😍" : ok ? "😃" : status === "warning" ? "🙂" : "🤔";

  // Where the waiter stands, as a share of the floor's width.
  let waiter = 8;
  if (data.level === 2) waiter = served ? 80 : data.message ? 62 : data.status ? 36 : 12;
  if (data.level === 3) waiter = served ? 8 : data.dish === "Pizza ready" ? 45 : 78;

  return (
    <div className="scene" aria-label="Restaurant">
      <div className="board">
        {data.level === 1 && (
          <ul className="card">
            <li className="card-title">MENU</li>
            {ITEMS.map((item, i) => {
              const line = data.lines[i];
              return (
                <li key={item} className="menu-row">
                  <span aria-hidden>{FOOD[i]}</span>
                  <span key={line} className={line ? "pop" : "blank"}>
                    {line || "……"}
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        {data.level === 2 && (
          <div className="card">
            <div className="card-title">API</div>
            <div>Request: {"{ item: \"Pizza\" }"}</div>
            <div key={`${data.status}${data.message}`} className="pop">
              Response: {data.status || "…"} {data.message}
            </div>
          </div>
        )}

        {data.level === 3 && (
          <div className="card">
            <div className="card-title">PANTRY</div>
            <div key={`d${data.dough}`} className="pop">
              Dough: {"🫓".repeat(clamp(data.dough))} {data.dough}
            </div>
            <div key={`c${data.cheese}`} className="pop">
              Cheese: {"🧀".repeat(clamp(data.cheese))} {data.cheese}
            </div>
            <div key={data.dish} className="pop">
              Dish: {data.dish || "…"}
            </div>
          </div>
        )}
      </div>

      <div className="floor" aria-hidden>
        <div className="actor" style={{ left: "88%" }}>
          <span className="bubble">{mood}</span>
          <span className="bob">{data.level === 3 ? "👨‍🍳" : "🧑"}</span>
        </div>
        {/* A full-width track lets translateX use a share of the floor. */}
        <div className="track" style={{ transform: `translateX(${waiter}%)` }}>
          <div className="actor waiter">
            <span className="carry">
              {served ? "🍕" : data.level === 2 && data.message ? "📝" : data.level === 3 && data.dish === "Pizza ready" ? "🍕" : ""}
            </span>
            <span className="bob">🤵</span>
          </div>
        </div>
        <div className="table" />
      </div>
    </div>
  );
}

const clamp = (n: number) => Math.max(0, Math.min(5, Math.floor(n) || 0));
