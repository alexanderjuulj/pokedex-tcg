import type React from "react";
import { useState } from "react";
import { Dialog, EmptyState, Spinner } from "@/components/ui";
import { PageHeader, PageLayout } from "@/components/layout";
import { useOwnedCards, usePortfolioValueHistory } from "@/hooks/queries";
import { CardGrid, CardsWorth } from "@/features/cards/components";
import { PortfolioPicker } from "./components";

// The cards worth something that don't belong in a binder, picked by hand,
// the most valuable first.
const PortfolioPage: React.FC = () => {
  const { data, isLoading, error } = useOwnedCards();
  const history = usePortfolioValueHistory();
  const [picking, setPicking] = useState(false);

  const cards = (data ?? [])
    .filter((card) => card.in_portfolio)
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1));

  return (
    <PageLayout>
      <PageHeader
        headline="Portfolio"
        desc="Valuable cards you keep outside the binders"
        type="card"
        onAdd={() => setPicking(true)}
      />
      {isLoading ? (
        <Spinner />
      ) : error ? (
        <EmptyState message={`Failed to load: ${error.message}`} />
      ) : cards.length ? (
        <>
          <CardsWorth
            name="the portfolio"
            value={cards.reduce((total, card) => total + (card.value ?? 0), 0)}
            valued={cards.filter((card) => card.value !== null).length}
            held={cards.length}
            history={history.data}
          />
          <CardGrid cards={cards} showValue />
        </>
      ) : (
        <EmptyState message="No cards here yet. Tap + to pick from the cards you keep outside the binders." />
      )}
      <Dialog open={picking} onOpenChange={setPicking} title="Add to the portfolio">
        <PortfolioPicker cards={data ?? []} />
      </Dialog>
    </PageLayout>
  );
};

export default PortfolioPage;
