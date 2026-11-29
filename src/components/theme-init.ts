import { atmosphereKey, readAtmosphere } from "./atmosphere-preference";

export const themeInit = `(() => {
  try {
    document.documentElement.dataset.atmosphere =
      (${readAtmosphere.toString()})(localStorage.getItem(${JSON.stringify(atmosphereKey)}));
  } catch {}
})();`;
