import type React from "react";
import { useState } from "react";
import {
  Button,
  Checkbox,
  DateInput,
  Field,
  Flex,
  Form,
  Grid,
  Input,
  Select,
  Text,
  Textarea,
} from "@/components/ui";
import { CARD_INVALIDATES } from "@/constants/invalidates";
import {
  useCatalogCardPokemon,
  useOrigins,
  useOwnedCards,
  usePokedex,
  usePurchaseItems,
  usePutInBinder,
  usePutInPocket,
  useSetCardOrigin,
  useTableMutations,
  type CatalogCard,
  type OwnedCard,
} from "@/hooks/queries";
import { parsePrice, priceInput, VALUE_CURRENCY } from "@/lib/money";
import { formatCardNumber, formatDexNumber } from "@/lib/pokemon";
import { emptyToNull } from "@/lib/utils";
import {
  CONDITION_LABELS,
  FINISH_LABELS,
  GRADING_LABELS,
  LANGUAGE_LABELS,
} from "../../constants";
import { pulledFromChoices } from "@/features/spending/spending";
import { useBinderLayout } from "@/features/binders/hooks";
import { justAdded } from "../../carry";
import { carriedOrigin, NEW_ORIGIN, originItems } from "../../origins";
import { placementChoices, type Placement } from "../../placement";
import type { CardFinish } from "../../types";
import CardImage from "../CardImage/CardImage";
import styles from "./CardForm.module.scss";

const toItems = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

const CONDITION_ITEMS = toItems(CONDITION_LABELS);
const LANGUAGE_ITEMS = toItems(LANGUAGE_LABELS);
const GRADING_ITEMS = [{ value: "none", label: "Not graded" }, ...toItems(GRADING_LABELS)];

// The printed card the form is about, from the catalogue (adding) or from the
// card itself (editing).
type Printed = {
  catalogCardId: number;
  name: string | null;
  setName: string | null;
  number: string | null;
  setCardCount: number | null;
  hasImage: boolean | null;
  finishes: CardFinish[];
  hasFirstEdition: boolean;
  pokemonCount: number;
};

function printedFrom(source: CatalogCard | OwnedCard): Printed | null {
  const catalogCardId = "catalog_card_id" in source ? source.catalog_card_id : source.id;
  if (catalogCardId === null) return null;
  const finishes = (
    [
      source.has_normal && "normal",
      source.has_holo && "holo",
      source.has_reverse && "reverse_holo",
    ] as const
  ).filter((finish): finish is CardFinish => Boolean(finish));
  return {
    catalogCardId,
    name: source.name,
    setName: source.set_name,
    number: "local_id" in source ? source.local_id : source.number,
    setCardCount: source.set_card_count,
    hasImage: source.has_image,
    // TCGdex doesn't know the versions of every card: offer all then.
    finishes: finishes.length ? finishes : ["normal", "holo", "reverse_holo"],
    hasFirstEdition: Boolean(source.has_first_edition),
    pokemonCount: source.pokemon_count ?? 1,
  };
}

type CardFormProps = {
  // null = add.
  card: OwnedCard | null;
  // Adding: the Pokémon whose page it was added from, and the printed card
  // picked from its catalogue (null: entered by hand).
  pokemonId: number;
  catalogCard: CatalogCard | null;
  onDone: () => void;
};

const CardForm: React.FC<CardFormProps> = ({ card, pokemonId: initialPokemonId, catalogCard, onDone }) => {
  const { create, update } = useTableMutations("cards", CARD_INVALIDATES);
  const source = card ?? catalogCard;
  const printed = source ? printedFrom(source) : null;
  const finishes = printed?.finishes ?? (["normal", "holo", "reverse_holo"] as CardFinish[]);

  const [pokemonId, setPokemonId] = useState(String(card?.pokemon_id ?? initialPokemonId));
  const [cardName, setCardName] = useState(card?.name ?? "");
  const [cardSet, setCardSet] = useState(card?.set_name ?? "");
  const [cardNumber, setCardNumber] = useState(card?.number ?? "");
  const [finish, setFinish] = useState<string>(card?.finish ?? finishes[0]);
  const [firstEdition, setFirstEdition] = useState(card?.first_edition ?? false);
  const [condition, setCondition] = useState(card?.condition ?? "mint");
  const [grading, setGrading] = useState(card?.grading_company ?? "none");
  const [grade, setGrade] = useState(card?.grade ?? "");
  const [acquiredOn, setAcquiredOn] = useState(card?.acquired_on ?? "");
  const [location, setLocation] = useState(card?.location ?? "");
  const [ownValue, setOwnValue] = useState(priceInput(card?.own_value ?? null, VALUE_CURRENCY));
  const [notes, setNotes] = useState(card?.notes ?? "");
  const [error, setError] = useState<string | null>(null);

  // Which binder it goes in. Until one is picked (or when the pick no longer
  // fits, after "Counts for" or "Grading" changes), where it is or belongs.
  const layout = useBinderLayout();
  const owned = useOwnedCards();
  // Until one is picked, the one it has, or for a new card the language of
  // the card added just before it (a German pack logged card by card).
  const [pickedLanguage, setPickedLanguage] = useState<string | null>(null);
  const language =
    pickedLanguage ?? (card ? card.language : justAdded(owned.data?.[0])?.language) ?? "en";
  const putInPocket = usePutInPocket();
  const putInBinder = usePutInBinder();
  const [chosen, setChosen] = useState<Placement | null>(null);
  const choices = placementChoices(
    card,
    Number(pokemonId),
    grading !== "none",
    layout,
    owned.data ?? [],
  );
  const placement =
    chosen && choices.items.some((item) => item.value === chosen) ? chosen : choices.initial;

  // The purchase line it was pulled from. Until one is picked, the one it
  // has, or for a new card the newest purchase of its set.
  const purchaseItems = usePurchaseItems();
  const [pickedPurchase, setPickedPurchase] = useState<string | null>(null);
  const pulledFrom = pulledFromChoices(
    purchaseItems.data ?? [],
    card,
    catalogCard?.card_set_id ?? null,
  );
  const purchaseItem = pickedPurchase ?? pulledFrom.initial;

  // Where it came from, when not from a purchase: an old collection, a gift.
  // Until one is picked, the one it has, or for a new card the one the card
  // added just before it came from (logging a collection card by card).
  const origins = useOrigins();
  const setCardOrigin = useSetCardOrigin();
  const [pickedOrigin, setPickedOrigin] = useState<string | null>(null);
  const [newOrigin, setNewOrigin] = useState("");
  const startOrigin = card ? card.origin_id : carriedOrigin(owned.data?.[0], origins.data ?? []);
  const origin = pickedOrigin ?? (startOrigin === null ? "none" : String(startOrigin));
  const fromPurchase = purchaseItem !== "none";

  // A tag-team card counts for one of the Pokémon on it.
  const pokedex = usePokedex();
  const onCard = useCatalogCardPokemon(
    printed && printed.pokemonCount > 1 ? printed.catalogCardId : null,
  );
  const pokemonItems = (onCard.data ?? []).map((id) => ({
    value: String(id),
    label: `${formatDexNumber(id)} ${pokedex.data?.find((p) => p.id === id)?.name ?? ""}`,
  }));
  const finishItems = [...new Set([...finishes, finish as CardFinish])].map((value) => ({
    value,
    label: FINISH_LABELS[value],
  }));

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = parsePrice(ownValue);
    if (ownValue.trim() && value === null) {
      setError("Your value should be an amount, like 12.50.");
      return;
    }
    const graded = grading !== "none";
    const values = {
      pokemon_id: Number(pokemonId),
      finish,
      first_edition: firstEdition,
      condition,
      language,
      grading_company: graded ? grading : null,
      grade: graded ? emptyToNull(grade) : null,
      acquired_on: emptyToNull(acquiredOn),
      // Where it's kept outside the binders.
      location: placement === "none" ? emptyToNull(location) : null,
      notes: emptyToNull(notes),
      own_value: value,
      purchase_item_id: fromPurchase ? Number(purchaseItem) : null,
      // A new origin is made after the save, by its name (set_card_origin).
      origin_id: fromPurchase || origin === "none" || origin === NEW_ORIGIN ? null : Number(origin),
      ...(!printed && {
        name: cardName.trim(),
        set_name: emptyToNull(cardSet),
        number: emptyToNull(cardNumber),
      }),
    };
    // Its binder and pocket, saved with it; a pocket another card fills or a
    // free binder's next pocket follows the save. A card moving to another
    // Pokémon leaves its pocket, and the triggers find the pocket a card.
    const plan = choices.plan(placement);
    try {
      let id: number;
      if (card) {
        const saved = await update.mutateAsync({ id: card.id!, values: { ...values, ...plan.values } });
        id = saved.id;
      } else {
        const saved = await create.mutateAsync({
          ...values,
          ...plan.values,
          catalog_card_id: printed?.catalogCardId ?? null,
        });
        id = saved.id;
      }
      if (!fromPurchase && origin === NEW_ORIGIN) {
        await setCardOrigin.mutateAsync({
          card_ids: [id],
          new_origin: { name: newOrigin.trim(), notes: null },
        });
      }
      if (plan.then && "pocket" in plan.then) {
        await putInPocket.mutateAsync({ card_id: id, binder_id: plan.then.pocket });
      } else if (plan.then) {
        await putInBinder.mutateAsync({ card_id: id, binder_id: plan.then.binder });
      }
      onDone();
    } catch (submitError) {
      setError((submitError as Error).message);
    }
  };

  return (
    <Form onSubmit={onSubmit} error={error}>
      {printed ? (
        <Flex gap="3" align="center">
          <CardImage
            catalogCardId={printed.catalogCardId}
            hasImage={printed.hasImage}
            size="low"
            alt={printed.name ?? ""}
            className={styles.preview}
          />
          <Flex direction="column" minWidth="0">
            <Text size="3" weight="bold">
              {printed.name}
            </Text>
            <Text size="1" color="gray">
              {printed.setName} · {formatCardNumber(printed.number, printed.setCardCount)}
            </Text>
          </Flex>
        </Flex>
      ) : (
        <Grid columns={{ initial: "1", xs: "2" }} gap="4">
          <Field label="Card name">
            <Input value={cardName} onChange={(e) => setCardName(e.target.value)} required />
          </Field>
          <Field label="Set">
            <Input value={cardSet} onChange={(e) => setCardSet(e.target.value)} />
          </Field>
          <Field label="Number">
            <Input value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} placeholder="4/102" />
          </Field>
        </Grid>
      )}
      <Flex direction="column" gap="2">
        <Field label="Binder">
          <Select
            value={placement}
            onValueChange={(value) => setChosen(value as Placement)}
            items={choices.items}
            required
          />
        </Field>
        {choices.hint(placement) && (
          <Text size="2" color="gray">
            {choices.hint(placement)}
          </Text>
        )}
      </Flex>
      {placement === "none" && (
        <Field label="Kept where">
          <Input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={grading !== "none" ? "The slab box, a display case…" : "A top loader, the shoebox…"}
          />
        </Field>
      )}
      <Grid columns={{ initial: "1", xs: "2" }} gap="4">
        {pokemonItems.length > 1 && (
          <Field label="Counts for">
            <Select value={pokemonId} onValueChange={setPokemonId} items={pokemonItems} required />
          </Field>
        )}
        <Field label="Version">
          <Select value={finish} onValueChange={setFinish} items={finishItems} required />
        </Field>
        <Field label="Language">
          <Select value={language} onValueChange={setPickedLanguage} items={LANGUAGE_ITEMS} required />
        </Field>
        <Field label="Grading">
          <Select value={grading} onValueChange={setGrading} items={GRADING_ITEMS} required />
        </Field>
        {/* A graded card's grade says how it is; its condition is still saved
            (the column needs one) but not asked for or shown. */}
        {grading !== "none" ? (
          <Field label="Grade">
            <Input value={grade} onChange={(e) => setGrade(e.target.value)} placeholder="10" required />
          </Field>
        ) : (
          <Field label="Condition">
            <Select value={condition} onValueChange={setCondition} items={CONDITION_ITEMS} required />
          </Field>
        )}
        <Field label="Got it on">
          <DateInput value={acquiredOn} onChange={setAcquiredOn} />
        </Field>
      </Grid>
      {pulledFrom.items.length > 1 && (
        <Field label="Pulled from">
          <Select
            value={purchaseItem}
            onValueChange={setPickedPurchase}
            items={pulledFrom.items}
            searchable={pulledFrom.items.length > 8}
            required
          />
        </Field>
      )}
      {/* A card from a pack you logged came from there; any other can say
          where: an old collection, a gift, a trade. */}
      {!fromPurchase && (
        <Field label="Came from">
          <Select
            value={origin}
            onValueChange={setPickedOrigin}
            items={originItems(origins.data ?? [], { withNone: true })}
            searchable={(origins.data?.length ?? 0) > 8}
            required
          />
        </Field>
      )}
      {!fromPurchase && origin === NEW_ORIGIN && (
        <Field label="Where">
          <Input
            value={newOrigin}
            onChange={(e) => setNewOrigin(e.target.value)}
            placeholder="My childhood cards, a gift from Grandma…"
            required
          />
        </Field>
      )}
      {(!printed || printed.hasFirstEdition) && (
        <Checkbox label="1st edition" checked={firstEdition} onCheckedChange={setFirstEdition} />
      )}
      {/* Adding stays quick: a price comes by itself, unless the catalogue
          doesn't know the card or it's graded. */}
      {(card || !printed || grading !== "none") && (
        <Flex direction="column" gap="2">
          <Field label="Your value (€)">
            <Input
              inputMode="decimal"
              value={ownValue}
              onChange={(e) => setOwnValue(e.target.value)}
              placeholder={
                card?.market_value ? priceInput(card.market_value, VALUE_CURRENCY) : "12.50"
              }
            />
          </Field>
          <Text size="2" color="gray">
            Only if the market price is wrong or missing: it counts instead.
          </Text>
        </Flex>
      )}
      <Field label="Its story">
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Who pulled it, what makes it special…"
        />
      </Field>
      <Flex direction={{ initial: "column", xs: "row" }}>
        <Button
          type="submit"
          disabled={
            create.isPending ||
            update.isPending ||
            putInPocket.isPending ||
            putInBinder.isPending ||
            setCardOrigin.isPending
          }
        >
          {card ? "Save" : "Add card"}
        </Button>
      </Flex>
    </Form>
  );
};

export default CardForm;
