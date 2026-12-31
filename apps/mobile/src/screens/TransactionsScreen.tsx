import {
  AppText,
  Button,
  EmptyState,
  Field,
  FloatingActionButton,
  MotionCrossFade,
  Row,
  Screen,
  useTheme,
} from "@expense/ui";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  SectionList,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TransactionRow } from "../components/TransactionRow";
import type { EntryOption, TransactionType } from "../data/types";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { useRepositoryData } from "../hooks/useRepositoryData";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";
import { sortEntryOptionsAlphabetically } from "./entryForm";
import {
  copyTransactionFilters,
  dateFromPicker,
  dateRangeError,
  emptyTransactionFilters,
  groupTransactionsByPeriod,
  pickerDateFromFinancialDate,
  transactionFilterGroupCount,
  transactionQueryFromFilters,
  toggleFilterValue,
  type DateFilter,
  type TransactionFilterSelection,
} from "./transactionFilters";

const transactionTypes: readonly { id: TransactionType; name: string }[] = [
  { id: "expense", name: "Expense" },
  { id: "income", name: "Income" },
  { id: "transfer", name: "Transfer" },
  { id: "repayment", name: "Repayment" },
  { id: "refund", name: "Refund" },
  { id: "adjustment", name: "Adjustment" },
];

type DatePickerTarget = "startDate" | "endDate";

// 44x44 pt minimum hit area for icon controls inside the search field.
const trailingIconButtonStyle = {
  minWidth: 44,
  minHeight: 44,
  alignItems: "center",
  justifyContent: "center",
  borderRadius: 22,
} as const;

export function TransactionsScreen(): React.JSX.Element {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { repository, workspace, workspaceId, refreshToken } = useFinance();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const [search, setSearch] = useState("");
  const searchInputRef = useRef<React.ComponentRef<typeof Field>>(null);
  const [sort, setSort] = useState<"newest" | "oldest" | "merchant">("newest");
  const [applied, setApplied] = useState(emptyTransactionFilters);
  const [draft, setDraft] = useState(emptyTransactionFilters);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<DatePickerTarget | null>(
    null,
  );
  const [pickerDraft, setPickerDraft] = useState(() => new Date());

  const query = useMemo(
    () => transactionQueryFromFilters(applied, search, sort),
    [applied, search, sort],
  );
  const loadTransactions = useCallback(
    () => repository.transactions(workspaceId, query),
    [query, repository, workspaceId],
  );
  const {
    data,
    loading,
    error,
    recovery,
    retry: retryTransactions,
  } = useRepositoryData(loadTransactions, refreshToken);
  const transactionSections = useMemo(
    () => groupTransactionsByPeriod(data ?? [], workspace.dateFormat),
    [data, workspace.dateFormat],
  );
  const transactionFeedbackKey = useMemo(
    () => JSON.stringify({ search, applied, sort }),
    [search, applied, sort],
  );
  const loadOptions = useCallback(
    () => repository.transactionFilterOptions(workspaceId),
    [repository, workspaceId],
  );
  const {
    data: filterOptions,
    loading: loadingOptions,
    error: filterOptionsError,
    recovery: filterOptionsRecovery,
    retry: retryOptions,
  } = useRepositoryData(loadOptions, refreshToken);
  const sortedAccounts = useMemo(
    () => sortEntryOptionsAlphabetically(filterOptions?.accounts ?? []),
    [filterOptions],
  );
  // Leaf-only category options arrive grouped by the data layer; keep that order
  // so child leaves stay under their parent heading instead of being re-sorted.
  const sortedCategories = filterOptions?.categories ?? [];
  const activeFilterCount = transactionFilterGroupCount(applied);
  const customRangeError = dateRangeError(draft.date);
  useEffect(() => {
    setApplied(emptyTransactionFilters());
    setDraft(emptyTransactionFilters());
  }, [workspaceId]);

  const openFilters = (): void => {
    setDraft(copyTransactionFilters(applied));
    setFilterSheetOpen(true);
  };

  const applyFilters = (): void => {
    if (dateRangeError(draft.date)) return;
    setApplied(copyTransactionFilters(draft));
    setFilterSheetOpen(false);
  };

  const resetDraft = (): void => {
    setDraft(emptyTransactionFilters());
  };

  const clearAppliedFilters = (): void => {
    setApplied(emptyTransactionFilters());
  };

  // Clearing the search keeps focus in the input so the user can type a new query.
  const clearSearch = (): void => {
    setSearch("");
    searchInputRef.current?.focus();
  };

  const selectDatePreset = (
    preset: "all" | "this-month" | "last-month" | "custom",
  ): void => {
    if (preset === "custom") {
      const today = dateFromPicker(new Date());
      setDraft((current) => ({
        ...current,
        date:
          current.date.preset === "custom"
            ? current.date
            : { preset: "custom", startDate: today, endDate: today },
      }));
      return;
    }
    setDraft((current) => ({ ...current, date: { preset } }));
  };

  const openDatePicker = (target: DatePickerTarget): void => {
    const date = draft.date.preset === "custom" ? draft.date[target] : "";
    setPickerDraft(
      date ? pickerDateFromFinancialDate(date) : new Date(),
    );
    setPickerTarget(target);
  };

  const commitPickedDate = (target: DatePickerTarget, date: Date): void => {
    const value = dateFromPicker(date);
    setDraft((current) => {
      const currentDate: Extract<DateFilter, { preset: "custom" }> =
        current.date.preset === "custom"
          ? { ...current.date }
          : {
              preset: "custom" as const,
              startDate: value,
              endDate: value,
            };
      return {
        ...current,
        date: {
          preset: "custom",
          startDate: target === "startDate" ? value : currentDate.startDate,
          endDate: target === "endDate" ? value : currentDate.endDate,
        },
      };
    });
  };

  const handleAndroidDateChange = (
    eventType: string,
    selectedDate?: Date,
  ): void => {
    const target = pickerTarget;
    setPickerTarget(null);
    if (eventType === "set" && selectedDate && target) {
      commitPickedDate(target, selectedDate);
    }
  };

  return (
    <Screen padded={false}>
      <View style={{ flex: 1, paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}>
      <WorkspaceHeader title="Transactions" />
      <View style={{ marginBottom: theme.spacing.sm }}>
        <Field
          ref={searchInputRef}
          label="Search descriptions, categories, or accounts"
          value={search}
          onChangeText={setSearch}
          placeholder="Search transactions"
          returnKeyType="search"
          trailing={
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              {search.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  onPress={clearSearch}
                  style={trailingIconButtonStyle}
                >
                  <MaterialCommunityIcons
                    name="close-circle"
                    size={20}
                    color={theme.colors.muted}
                  />
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  activeFilterCount > 0
                    ? `Filters, ${activeFilterCount} active`
                    : "Filters"
                }
                onPress={openFilters}
                style={[
                  trailingIconButtonStyle,
                  activeFilterCount > 0
                    ? { backgroundColor: theme.colors.surfaceStrong }
                    : null,
                ]}
              >
                <MaterialCommunityIcons
                  name={activeFilterCount > 0 ? "filter" : "filter-outline"}
                  size={22}
                  color={
                    activeFilterCount > 0
                      ? theme.colors.primary
                      : theme.colors.muted
                  }
                />
                {activeFilterCount > 0 ? (
                  <View
                    accessible={false}
                    style={{
                      position: "absolute",
                      top: 4,
                      right: 4,
                      minWidth: 18,
                      height: 18,
                      borderRadius: 9,
                      paddingHorizontal: 4,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: theme.colors.primary,
                    }}
                  >
                    <Text
                      style={{
                        color: theme.colors.onPrimary,
                        fontSize: 11,
                        fontWeight: "700",
                      }}
                    >
                      {activeFilterCount}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            </View>
          }
        />
      </View>
      <AppliedFilterSummary
        selection={applied}
        accounts={filterOptions?.accounts ?? []}
        categories={filterOptions?.categories ?? []}
        onOpen={openFilters}
        onClear={clearAppliedFilters}
      />
      <View
        accessibilityLabel="Sort transactions"
        style={{ marginBottom: theme.spacing.sm }}
      >
        <AppText variant="caption" color={theme.colors.muted}>
          Sort by
        </AppText>
        <Row style={{ flexWrap: "wrap", justifyContent: "flex-start" }}>
          <Choice
            label="Newest"
            selected={sort === "newest"}
            onPress={() => setSort("newest")}
          />
          <Choice
            label="Oldest"
            selected={sort === "oldest"}
            onPress={() => setSort("oldest")}
          />
          <Choice
            label="A–Z"
            selected={sort === "merchant"}
            onPress={() => setSort("merchant")}
          />
        </Row>
      </View>

      {error ? (
        <EmptyState
          title={recovery?.title ?? "Transactions unavailable"}
          description={`${recovery?.description ?? error} Retrying reloads transactions and filter choices. No saved data or applied filters are changed.`}
          action={
            recovery?.retryability === "non_retryable"
              ? <AppText variant="caption" color={theme.colors.muted}>Restore a compatible backup</AppText>
              : <Button label="Try again" onPress={retryTransactions} />
          }
        />
      ) : null}
      {loading ? (
        <ActivityIndicator
          accessibilityLabel="Loading transactions"
          style={{ margin: 24 }}
          color={theme.colors.primary}
        />
      ) : null}
      {!loading && !error && data?.length === 0 ? (
        <EmptyState
          title="No matching transactions"
          description="Try a different search or broaden your filters."
          action={
            <Row style={{ justifyContent: "center", flexWrap: "wrap" }}>
              <Button label="Edit filters" variant="secondary" onPress={openFilters} />
              {activeFilterCount > 0 ? (
                <Button
                  label="Clear all filters"
                  variant="secondary"
                  onPress={clearAppliedFilters}
                />
              ) : null}
            </Row>
          }
        />
      ) : null}
      {!error ? (
        <SectionList
          style={{ flex: 1, marginTop: theme.spacing.sm }}
          sections={transactionSections}
          contentContainerStyle={{
            paddingBottom: Math.max(112, tabBarHeight + 48),
          }}
          keyExtractor={(item) => item.id}
          renderSectionHeader={({ section }) => (
            <View
              accessibilityRole="header"
              style={{
                paddingTop: theme.spacing.md,
                paddingBottom: theme.spacing.sm,
                backgroundColor: theme.colors.background,
              }}
            >
              <AppText
                variant="caption"
                color={theme.colors.muted}
                accessibilityRole="header"
              >
                {section.title}
              </AppText>
            </View>
          )}
          renderItem={({ item }) => (
            <MotionCrossFade
              stateKey={`${transactionFeedbackKey}:${item.id}`}
              testID={`transaction-motion-${item.id}`}
              accessibilityLiveRegion="none"
            >
              <TransactionRow
                transaction={item}
                onPress={() =>
                  navigation.navigate("TransactionDetail", {
                    transactionId: item.id,
                  })
                }
              />
            </MotionCrossFade>
          )}
        />
      ) : null}
      </View>

      <FloatingActionButton
        onPress={() => navigation.navigate("FastEntry")}
        bottom={
          tabBarHeight +
          Math.max(theme.spacing.lg, insets.bottom)
        }
      />

      <Modal
        animationType="slide"
        presentationStyle="pageSheet"
        visible={filterSheetOpen}
        onRequestClose={() => setFilterSheetOpen(false)}
      >
        <View
          accessibilityViewIsModal
          style={{
            flex: 1,
            backgroundColor: theme.colors.background,
            paddingHorizontal: theme.spacing.lg,
            paddingTop: Math.max(theme.spacing.lg, insets.top),
            paddingBottom: Math.max(theme.spacing.md, insets.bottom),
          }}
        >
          <Row style={{ marginBottom: theme.spacing.md }}>
            <AppText variant="heading" accessibilityRole="header">
              Filter transactions
            </AppText>
            <Button
              label="Cancel"
              variant="secondary"
              onPress={() => setFilterSheetOpen(false)}
            />
          </Row>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: theme.spacing.lg, paddingBottom: 8 }}
          >
            <SelectionGroup label="Transaction types">
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {transactionTypes.map((option) => (
                  <Choice
                    key={option.id}
                    label={option.name}
                    selected={draft.types.includes(option.id)}
                    onPress={() =>
                      setDraft((current) => ({
                        ...current,
                        types: toggleFilterValue(current.types, option.id),
                      }))
                    }
                  />
                ))}
              </View>
            </SelectionGroup>
            <SelectionGroup label="Categories">
              {loadingOptions ? (
                <AppText variant="caption">Loading categories…</AppText>
              ) : filterOptionsError ? (
                <View>
                  <AppText variant="heading" accessibilityRole="header">
                    {filterOptionsRecovery?.title ?? "Filter choices unavailable"}
                  </AppText>
                  <AppText variant="caption">
                    {filterOptionsRecovery?.description ?? filterOptionsError}{" "}
                    Retrying reloads filter choices. No saved data or entered filters are changed.
                  </AppText>
                  {filterOptionsRecovery?.retryability === "non_retryable" ? (
                    <AppText variant="caption" color={theme.colors.muted}>
                      Restore a compatible backup
                    </AppText>
                  ) : (
                    <Button
                      label="Try again"
                      variant="secondary"
                      onPress={retryOptions}
                    />
                  )}
                </View>
              ) : sortedCategories.length === 0 ? (
                <AppText variant="caption">No categories available.</AppText>
              ) : (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {sortedCategories.map((option) => (
                    <Choice
                      key={option.id}
                      label={option.path ?? option.name}
                      selected={draft.categoryIds.includes(option.id)}
                      onPress={() =>
                        setDraft((current) => ({
                          ...current,
                          categoryIds: toggleFilterValue(
                            current.categoryIds,
                            option.id,
                          ),
                        }))
                      }
                    />
                  ))}
                </View>
              )}
            </SelectionGroup>
            <SelectionGroup label="Account">
              {loadingOptions ? (
                <AppText variant="caption">Loading accounts…</AppText>
              ) : filterOptionsError ? null : (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  <Choice
                    label="All accounts"
                    selected={!draft.accountId}
                    onPress={() =>
                      setDraft((current) => ({
                        ...current,
                        accountId: undefined,
                      }))
                    }
                  />
                  {sortedAccounts.map((option) => (
                    <Choice
                      key={option.id}
                      label={option.name}
                      selected={draft.accountId === option.id}
                      onPress={() =>
                        setDraft((current) => ({
                          ...current,
                          accountId: option.id,
                        }))
                      }
                    />
                  ))}
                </View>
              )}
            </SelectionGroup>
            <SelectionGroup label="Direction">
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <Choice
                  label="Any direction"
                  selected={draft.direction === "all"}
                  onPress={() =>
                    setDraft((current) => ({ ...current, direction: "all" }))
                  }
                />
                <Choice
                  label="Money in"
                  selected={draft.direction === "in"}
                  onPress={() =>
                    setDraft((current) => ({ ...current, direction: "in" }))
                  }
                />
                <Choice
                  label="Money out"
                  selected={draft.direction === "out"}
                  onPress={() =>
                    setDraft((current) => ({ ...current, direction: "out" }))
                  }
                />
              </View>
            </SelectionGroup>
            <SelectionGroup label="Date">
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <Choice
                  label="All time"
                  selected={draft.date.preset === "all"}
                  onPress={() => selectDatePreset("all")}
                />
                <Choice
                  label="This month"
                  selected={draft.date.preset === "this-month"}
                  onPress={() => selectDatePreset("this-month")}
                />
                <Choice
                  label="Last month"
                  selected={draft.date.preset === "last-month"}
                  onPress={() => selectDatePreset("last-month")}
                />
                <Choice
                  label="Custom range"
                  selected={draft.date.preset === "custom"}
                  onPress={() => selectDatePreset("custom")}
                />
              </View>
              {draft.date.preset === "custom" ? (
                <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.sm }}>
                  {Platform.OS === "web" ? (
                    <>
                      <Field
                        label="Start date"
                        value={draft.date.startDate}
                        placeholder="YYYY-MM-DD"
                        onChangeText={(value) =>
                          setDraft((current) =>
                            current.date.preset === "custom"
                              ? {
                                  ...current,
                                  date: { ...current.date, startDate: value },
                                }
                              : current,
                          )
                        }
                      />
                      <Field
                        label="End date"
                        value={draft.date.endDate}
                        placeholder="YYYY-MM-DD"
                        onChangeText={(value) =>
                          setDraft((current) =>
                            current.date.preset === "custom"
                              ? {
                                  ...current,
                                  date: { ...current.date, endDate: value },
                                }
                              : current,
                          )
                        }
                      />
                    </>
                  ) : (
                    <>
                      <DateChoice
                        label="Start date"
                        value={draft.date.startDate}
                        onPress={() => openDatePicker("startDate")}
                      />
                      <DateChoice
                        label="End date"
                        value={draft.date.endDate}
                        onPress={() => openDatePicker("endDate")}
                      />
                    </>
                  )}
                  {customRangeError ? (
                    <Text
                      accessibilityRole="alert"
                      accessibilityLiveRegion="assertive"
                      style={{ color: theme.colors.danger }}
                    >
                      {customRangeError}
                    </Text>
                  ) : (
                    <AppText variant="caption">
                      Start and end dates are included.
                    </AppText>
                  )}
                </View>
              ) : null}
            </SelectionGroup>
          </ScrollView>
          <Row style={{ paddingTop: theme.spacing.md }}>
            <Button
              label="Reset"
              variant="secondary"
              onPress={resetDraft}
            />
            <Button
              label="Apply filters"
              disabled={Boolean(customRangeError)}
              onPress={applyFilters}
            />
          </Row>
        </View>
      </Modal>

      {pickerTarget && Platform.OS === "ios" ? (
        <Modal
          animationType="slide"
          presentationStyle="pageSheet"
          visible
          onRequestClose={() => setPickerTarget(null)}
        >
          <View
            style={{
              flex: 1,
              justifyContent: "center",
              backgroundColor: theme.colors.background,
              padding: theme.spacing.lg,
            }}
          >
            <Row>
              <Button
                label="Cancel date"
                variant="secondary"
                onPress={() => setPickerTarget(null)}
              />
              <Button
                label="Done"
                onPress={() => {
                  commitPickedDate(pickerTarget, pickerDraft);
                  setPickerTarget(null);
                }}
              />
            </Row>
            <DateTimePicker
              mode="date"
              display="spinner"
              value={pickerDraft}
              onChange={(event, selectedDate) => {
                if (event.type === "set" && selectedDate) {
                  setPickerDraft(selectedDate);
                }
              }}
            />
          </View>
        </Modal>
      ) : pickerTarget && Platform.OS === "android" ? (
        <DateTimePicker
          mode="date"
          display="default"
          value={pickerDraft}
          onChange={(event, selectedDate) =>
            handleAndroidDateChange(event.type, selectedDate)
          }
        />
      ) : null}
    </Screen>
  );
}

function SelectionGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View accessibilityLabel={label} accessibilityRole="summary">
      <AppText variant="heading">{label}</AppText>
      <View style={{ marginTop: theme.spacing.sm }}>{children}</View>
    </View>
  );
}

function Choice({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${selected ? "Selected: " : ""}${label}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        justifyContent: "center",
        borderRadius: theme.radius.pill,
        borderWidth: 1,
        borderColor: selected ? theme.colors.primary : theme.colors.border,
        backgroundColor: selected
          ? theme.colors.surfaceStrong
          : theme.colors.surface,
        paddingHorizontal: theme.spacing.md,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <AppText variant="caption">
        {selected ? "✓ " : ""}
        {label}
      </AppText>
    </Pressable>
  );
}

function DateChoice({
  label,
  value,
  onPress,
}: {
  label: string;
  value: string;
  onPress: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}. Choose ${label.toLowerCase()}`}
      onPress={onPress}
      style={{
        minHeight: 56,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: theme.radius.md,
        backgroundColor: theme.colors.surface,
        paddingHorizontal: theme.spacing.md,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <AppText>{`${label}: ${value}`}</AppText>
      <MaterialCommunityIcons
        name="calendar-month-outline"
        size={20}
        color={theme.colors.primary}
        accessible={false}
      />
    </Pressable>
  );
}

type AppliedFilterSegment = { label: string; values: string[] };

function appliedFilterSegments(
  selection: TransactionFilterSelection,
  accounts: readonly EntryOption[],
  categories: readonly EntryOption[],
): AppliedFilterSegment[] {
  const segments: AppliedFilterSegment[] = [];
  if (selection.types.length > 0) {
    segments.push({
      label: "Type",
      values: selection.types.map(
        (type) => transactionTypes.find((item) => item.id === type)?.name ?? type,
      ),
    });
  }
  if (selection.categoryIds.length > 0) {
    segments.push({
      label: "Category",
      values: selection.categoryIds.map((id) => {
        const category = categories.find((item) => item.id === id);
        return category?.path ?? category?.name ?? id;
      }),
    });
  }
  if (selection.accountId) {
    segments.push({
      label: "Account",
      values: [
        accounts.find((item) => item.id === selection.accountId)?.name ??
          selection.accountId,
      ],
    });
  }
  if (selection.direction !== "all") {
    segments.push({
      label: "Direction",
      values: [selection.direction === "in" ? "Money in" : "Money out"],
    });
  }
  if (selection.date.preset !== "all") {
    const date = selection.date;
    segments.push({
      label: "Date",
      values: [
        date.preset === "custom"
          ? `${date.startDate} – ${date.endDate}`
          : date.preset === "this-month"
            ? "This month"
            : "Last month",
      ],
    });
  }
  return segments;
}

function AppliedFilterSummary({
  selection,
  accounts,
  categories,
  onOpen,
  onClear,
}: {
  selection: TransactionFilterSelection;
  accounts: readonly EntryOption[];
  categories: readonly EntryOption[];
  onOpen: () => void;
  onClear: () => void;
}): React.JSX.Element | null {
  const { theme } = useTheme();
  const segments = appliedFilterSegments(selection, accounts, categories);
  if (segments.length === 0) return null;

  const visibleText = segments
    .map(({ label, values }) => {
      const extra = values.length > 1 ? ` +${values.length - 1}` : "";
      return `${label}: ${values[0]}${extra}`;
    })
    .join(" · ");
  const fullText = segments
    .map(({ label, values }) => `${label}: ${values.join(", ")}`)
    .join(" · ");

  return (
    <Row
      style={{
        alignItems: "center",
        gap: theme.spacing.sm,
        marginBottom: theme.spacing.sm,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Applied filters: ${fullText}`}
        accessibilityHint="Opens filters to change or remove them"
        onPress={onOpen}
        style={{ flex: 1, minWidth: 0, minHeight: 48, justifyContent: "center" }}
      >
        <Text
          numberOfLines={1}
          ellipsizeMode="tail"
          style={{ color: theme.colors.text, fontSize: 13, fontWeight: "500" }}
        >
          {visibleText}
        </Text>
      </Pressable>
      <Button label="Clear all" variant="secondary" onPress={onClear} />
    </Row>
  );
}

