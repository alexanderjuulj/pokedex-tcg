import type React from "react";
import { useState } from "react";
import { DropdownMenu, EmptyState, Spinner, Tabs } from "@/components/ui";
import { PageHeader, PageLayout } from "@/components/layout";
import { CURRENCIES } from "@/constants/currencies";
import {
  useGoneCards,
  useOwnedCards,
  usePurchaseItems,
  usePurchases,
  type Purchase,
} from "@/hooks/queries";
import { useCurrency } from "@/hooks/useCurrency";
import { useFormDialog } from "@/hooks/useFormDialog";
import { useTabParam } from "@/hooks/useTabParam";
import { PokedexSelect } from "@/features/pokedex/components";
import { CurrencyDialog, PurchaseDialog } from "@/features/spending/components";
import { usePokedexSpending } from "@/features/spending/hooks";
import { returnsByItem, spendingBySet } from "@/features/spending/spending";
import { ProfitStats, PurchaseList, SetSpending, SpendingStats } from "./components";

const TABS = ["purchases", "sets"];

const SpendingOverviewPage: React.FC = () => {
  const purchases = usePurchases();
  const items = usePurchaseItems();
  // The cards sold: what they brought back.
  const gone = useGoneCards();
  // And what the rest are worth now.
  const owned = useOwnedCards();
  const money = useCurrency();
  // The Pokémon you need are the chosen Pokédex's: a child's Kanto & Johto
  // apart from the master binder beside it.
  const spending = usePokedexSpending();
  const purchaseDialog = useFormDialog<Purchase>();
  const [choosingCurrency, setChoosingCurrency] = useState(false);
  const [tab, setTab] = useTabParam(TABS);

  const isLoading =
    purchases.isLoading ||
    items.isLoading ||
    money.isLoading ||
    gone.isLoading ||
    owned.isLoading ||
    spending.isLoading;
  const error = purchases.error ?? items.error ?? gone.error ?? owned.error ?? spending.error;
  const list = (purchases.data ?? []).map(spending.purchase);
  const lines = (items.data ?? []).map(spending.item);
  const cards = [...(owned.data ?? []), ...(gone.data ?? [])];
  const returns = returnsByItem(cards);

  return (
    <PageLayout>
      <PageHeader
        headline="Spending"
        desc="What the packs and boxes have cost, with the shipping"
        type="purchase"
        onAdd={() => purchaseDialog.create()}
        actions={
          <DropdownMenu
            items={[
              {
                label: `Currency: ${CURRENCIES[money.code]?.label ?? money.code}`,
                onSelect: () => setChoosingCurrency(true),
              },
            ]}
          />
        }
      />
      {isLoading ? (
        <Spinner />
      ) : error ? (
        <EmptyState message={`Failed to load: ${error.message}`} />
      ) : list.length ? (
        <>
          {spending.pokedex && (
            <PokedexSelect
              scopes={spending.pokedexes.withFinished}
              value={spending.pokedex}
              onChange={spending.pokedexes.show}
            />
          )}
          <SpendingStats
            pokedexLabel={spending.pokedex?.label ?? "the Pokédex"}
            purchases={list}
            items={lines}
            sold={(gone.data ?? []).filter((card) => card.gone_how === "sold")}
          />
          <ProfitStats purchases={list} items={lines} cards={cards} />
          <Tabs
            value={tab}
            onValueChange={setTab}
            items={[
              {
                value: "purchases",
                label: "Purchases",
                count: list.length,
                content: <PurchaseList purchases={list} items={lines} />,
              },
              {
                value: "sets",
                label: "By set",
                count: spendingBySet(lines, returns).length,
                content: <SetSpending items={lines} returns={returns} />,
              },
            ]}
          />
        </>
      ) : (
        <EmptyState message="No purchases yet. Add the packs and boxes you buy, with what they cost and the shipping, to see what the collection has cost." />
      )}
      <PurchaseDialog {...purchaseDialog.props} />
      <CurrencyDialog open={choosingCurrency} onOpenChange={setChoosingCurrency} />
    </PageLayout>
  );
};

export default SpendingOverviewPage;
