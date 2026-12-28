import { AppText, useTheme } from "@expense/ui";
import { CURRENCY_SCALES } from "@expense/validation";
import { useMemo, useState } from "react";
import { FlatList, Pressable, TextInput, View } from "react-native";
import { formatMoney } from "../data/money";

const QUICK_CURRENCY_CODES = ["INR", "USD", "EUR"] as const;
const SAMPLE_MINOR_AMOUNT = 12345;

interface CurrencyOption {
  code: string;
  name: string;
  symbol: string;
  sample: string;
}

const nameFormatter =
  typeof Intl.DisplayNames === "function"
    ? new Intl.DisplayNames(["en"], { type: "currency" })
    : null;

function currencySymbol(code: string): string {
  try {
    const part = new Intl.NumberFormat("en", {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
    })
      .formatToParts(0)
      .find((item) => item.type === "currency");
    return part?.value ?? code;
  } catch {
    return code;
  }
}

// The scale comes from the validation package's ISO 4217 table; names and symbols come from Intl.
const CURRENCY_OPTIONS: readonly CurrencyOption[] = Object.keys(CURRENCY_SCALES)
  .sort()
  .map((code) => {
    const scale = CURRENCY_SCALES[code] ?? 2;
    return {
      code,
      name: nameFormatter?.of(code) ?? code,
      symbol: currencySymbol(code),
      sample: formatMoney(SAMPLE_MINOR_AMOUNT, code, scale),
    };
  });

const OPTIONS_BY_CODE = new Map(
  CURRENCY_OPTIONS.map((option) => [option.code, option]),
);

function matchesSearch(option: CurrencyOption, query: string): boolean {
  return (
    option.code.toLowerCase().includes(query) ||
    option.name.toLowerCase().includes(query) ||
    option.symbol.toLowerCase().includes(query)
  );
}

export function CurrencyPicker({
  value = "INR",
  onChange,
}: {
  value?: string | undefined;
  onChange: (currency: string) => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();

  const filtered = useMemo(
    () =>
      normalizedQuery === ""
        ? CURRENCY_OPTIONS
        : CURRENCY_OPTIONS.filter((option) =>
            matchesSearch(option, normalizedQuery),
          ),
    [normalizedQuery],
  );

  const renderRow = (option: CurrencyOption) => {
    const checked = option.code === value;
    return (
      <Pressable
        key={option.code}
        accessibilityRole="radio"
        accessibilityLabel={`${option.name}, ${option.code}`}
        accessibilityState={{ checked }}
        onPress={() => onChange(option.code)}
        style={{
          minHeight: 44,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: theme.spacing.md,
          paddingVertical: theme.spacing.sm,
          borderRadius: theme.radius.md,
          backgroundColor: checked ? theme.colors.primary : theme.colors.surface,
        }}
      >
        <View style={{ flexShrink: 1 }}>
          <AppText
            variant="body"
            color={checked ? theme.colors.onPrimary : theme.colors.text}
          >
            {`${option.name} (${option.code})`}
          </AppText>
        </View>
        <AppText
          variant="caption"
          color={checked ? theme.colors.onPrimary : theme.colors.muted}
        >
          {option.sample}
        </AppText>
      </Pressable>
    );
  };

  return (
    <View style={{ gap: theme.spacing.sm }}>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Quick currency options"
        style={{ flexDirection: "row", gap: theme.spacing.sm }}
      >
        {QUICK_CURRENCY_CODES.map((code) => {
          const option = OPTIONS_BY_CODE.get(code);
          if (option === undefined) return null;
          const checked = code === value;
          return (
            <Pressable
              key={code}
              accessibilityRole="radio"
              accessibilityLabel={`${option.name}, ${code}`}
              accessibilityState={{ checked }}
              onPress={() => onChange(code)}
              style={{
                flex: 1,
                minHeight: 44,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: theme.radius.pill,
                backgroundColor: checked
                  ? theme.colors.primary
                  : theme.colors.surfaceStrong,
              }}
            >
              <AppText
                variant="body"
                color={checked ? theme.colors.onPrimary : theme.colors.text}
              >
                {code}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <TextInput
        accessibilityLabel="Search currencies"
        placeholder="Search by code, name, or symbol"
        placeholderTextColor={theme.colors.muted}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        autoCapitalize="characters"
        style={{
          minHeight: 44,
          paddingHorizontal: theme.spacing.md,
          borderWidth: 1,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.md,
          backgroundColor: theme.colors.surface,
          color: theme.colors.text,
        }}
      />

      {filtered.length === 0 ? (
        <AppText variant="body" color={theme.colors.muted}>
          No currencies match
        </AppText>
      ) : (
        <View accessibilityLabel="All currencies" style={{ maxHeight: 360 }}>
          <FlatList
            data={filtered}
            keyExtractor={(option: CurrencyOption) => option.code}
            renderItem={({ item }: { item: CurrencyOption }) => renderRow(item)}
            initialNumToRender={20}
            windowSize={5}
          />
        </View>
      )}
    </View>
  );
}
