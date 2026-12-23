import type React from "react";
import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { EmptyState, Flex, SearchInput } from "@/components/ui";
import { CARD_INVALIDATES } from "@/constants/invalidates";
import { useTableMutations, type OwnedCard } from "@/hooks/queries";
import { formatValue } from "@/lib/money";
import { formatCardNumber } from "@/lib/pokemon";
import { fold } from "@/lib/utils";
import { CardImage } from "@/features/cards/components";
import styles from "./PortfolioPicker.module.scss";

type PortfolioPickerProps = {
  // The whole collection: the ones in no binder can be picked.
  cards: OwnedCard[];
};

// Tap a card to put it in the portfolio, again to take it out.
const PortfolioPicker: React.FC<PortfolioPickerProps> = ({ cards }) => {
  const { update } = useTableMutations("cards", CARD_INVALIDATES, { silent: true });
  const [search, setSearch] = useState("");
  const query = fold(search.trim());
  const loose = cards.filter((card) => !card.binder_id);
  const shown = loose
    .filter(
      (card) =>
        !query ||
        [card.name, card.pokemon_name, card.set_name].some(
          (text) => text && fold(text).includes(query),
        ),
    )
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1));

  if (!loose.length) return <EmptyState message="Every card you have is in a binder." />;

  return (
    <Flex direction="column" gap="3">
      <SearchInput
        value={search}
        onValueChange={setSearch}
        label="Search your cards"
        placeholder="Card, Pokémon or set…"
      />
      {!shown.length && (
        <EmptyState message={`No card outside the binders matches "${search.trim()}".`} />
      )}
      <ul className={styles.list}>
        {shown.map((card) => (
          <li key={card.id}>
            <button
              type="button"
              className={styles.row}
              aria-pressed={card.in_portfolio ?? false}
              disabled={update.isPending && update.variables?.id === card.id}
              onClick={() =>
                update.mutate({ id: card.id!, values: { in_portfolio: !card.in_portfolio } })
              }
            >
              <CardImage
                catalogCardId={card.catalog_card_id}
                hasImage={card.has_image}
                size="low"
                alt=""
                className={styles.row_image}
              />
              <span className={styles.row_text}>
                <span className={styles.row_name}>{card.name}</span>
                <span className={styles.row_detail}>
                  {card.set_name ?? "Entered by hand"} ·{" "}
                  {formatCardNumber(card.number, card.set_card_count)}
                </span>
                <span className={styles.row_detail}>
                  {card.value === null ? "No price yet" : formatValue(card.value)}
                </span>
              </span>
              <span className={styles.row_mark} aria-hidden>
                {card.in_portfolio ? <Check size={18} /> : <Plus size={18} />}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Flex>
  );
};

export default PortfolioPicker;
