// 우주 배경: 3겹 별밭(시차 이동) + 반짝임 + 성운 + 고리 행성 + 유성
// 별 좌표는 시드 고정 난수로 만들어 서버/클라이언트 렌더 결과가 같음

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const FIELD = { w: 2400, h: 1600 };

function stars(count: number, seed: number, alphaMin: number, alphaMax: number, tint = false) {
  const r = rng(seed);
  const tints = ["255,255,255", "200,220,255", "255,236,210", "220,205,255"];
  return Array.from({ length: count }, () => {
    const x = Math.round(r() * FIELD.w);
    const y = Math.round(r() * FIELD.h);
    const a = (alphaMin + r() * (alphaMax - alphaMin)).toFixed(2);
    const c = tint ? tints[Math.floor(r() * tints.length)] : "255,255,255";
    return `${x}px ${y}px rgba(${c},${a})`;
  }).join(",");
}

const SMALL = stars(420, 11, 0.25, 0.75, true);
const MEDIUM = stars(130, 23, 0.45, 0.9, true);
const LARGE = stars(40, 37, 0.7, 1);
const TWINKLE = stars(60, 51, 0.8, 1);

export function SpaceBackdrop({ planet = true }: { planet?: boolean }) {
  return (
    <div className="space-backdrop" aria-hidden>
      <div className="nebula" />
      <div className="star-layer star-sm">
        <span style={{ boxShadow: SMALL }} />
        <span style={{ boxShadow: SMALL, top: FIELD.h }} />
      </div>
      <div className="star-layer star-md">
        <span style={{ boxShadow: MEDIUM }} />
        <span style={{ boxShadow: MEDIUM, top: FIELD.h }} />
      </div>
      <div className="star-layer star-lg">
        <span style={{ boxShadow: LARGE }} />
        <span style={{ boxShadow: LARGE, top: FIELD.h }} />
      </div>
      <div className="star-twinkle">
        <span style={{ boxShadow: TWINKLE }} />
      </div>
      {planet && (
        <div className="planet-wrap">
          <div className="planet" />
          <div className="planet-ring" />
        </div>
      )}
      <i className="shooting-star s1" />
      <i className="shooting-star s2" />
    </div>
  );
}
