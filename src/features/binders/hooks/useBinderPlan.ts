import { useState } from "react";
import type { Region } from "@/features/pokedex/types";
import { planPokedexBinders } from "../plan";

type BinderPlanStart = { pockets: string; pages: string; regionPages: boolean };

// A 9-pocket binder of 40 pages (360 cards): Kanto and Johto fill 29 of its
// pages.
const START: BinderPlanStart = { pockets: "9", pages: "40", regionPages: true };

// The binder size picked (for BinderSizeFields) and the Pokédex binders it
// makes of the regions picked, from `start`.
export function useBinderPlan(regions: Region[], start: BinderPlanStart = START) {
  const [pockets, setPockets] = useState(start.pockets);
  const [pages, setPages] = useState(start.pages);
  const [ownBinderEach, setOwnBinderEach] = useState(false);
  const [regionPages, setRegionPages] = useState(start.regionPages);
  const pageCount = Number(pages);
  const plan = Number.isInteger(pageCount)
    ? planPokedexBinders(
        regions,
        { pocketsPerPage: Number(pockets), pageCount },
        ownBinderEach,
        regionPages,
      )
    : [];
  return {
    plan,
    fields: {
      pockets,
      onPocketsChange: setPockets,
      pages,
      onPagesChange: setPages,
      ownBinderEach,
      onOwnBinderEachChange: setOwnBinderEach,
      regionPages,
      onRegionPagesChange: setRegionPages,
    },
  };
}
