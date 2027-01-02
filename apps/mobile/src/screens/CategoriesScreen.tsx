import {
  AppText,
  Button,
  Card,
  EmptyState,
  Field,
  Row,
  Screen,
  useTheme,
  useToast,
} from "@expense/ui";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  FlatList,
  findNodeHandle,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CategoryActionsSheet,
  type CategoryAction,
} from "../components/CategoryActionsSheet";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import {
  archiveBlockReason,
  CATEGORY_FILTER_OPTIONS,
  categoryPath,
  searchCategoryRows,
  type CategoryRow,
  type CategoryTypeFilter,
} from "../data/categories";
import type { CategoryView } from "../data/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";

type NativeViewRef = React.ComponentRef<typeof View>;

// 44x44 pt minimum hit area for icon controls inside the search field.
const trailingIconButtonStyle = {
  minWidth: 44,
  minHeight: 44,
  alignItems: "center",
  justifyContent: "center",
  borderRadius: 22,
} as const;

function focusNode(view: NativeViewRef | null): void {
  if (view === null) return;
  try {
    const handle = findNodeHandle(view);
    if (handle) {
      AccessibilityInfo.setAccessibilityFocus(handle);
    }
  } catch {
    return;
  }
}

function categoryTypeLabel(type: CategoryView["type"]): string {
  return type === "INCOME" ? "Income" : "Expense";
}

function categoryStateLabel(category: CategoryView): string {
  return category.archived
    ? "Archived"
    : category.active
      ? "Active"
      : "Inactive";
}

function pluralSubcategories(count: number): string {
  return `${count} subcategor${count === 1 ? "y" : "ies"}`;
}

function filterLabel(typeFilter: CategoryTypeFilter): string {
  return (
    CATEGORY_FILTER_OPTIONS.find((option) => option.id === typeFilter)?.name ??
    "All categories"
  );
}

function rowContextLine(
  row: CategoryRow,
  categories: readonly CategoryView[],
  searching: boolean,
): string {
  const { category } = row;
  const identity = searching
    ? category.parentId !== undefined
      ? categoryPath(category, categories)
      : row.roleLabel
    : row.parentName !== null
      ? `Subcategory of ${row.parentName}`
      : row.subcategoryCount > 0
        ? `${row.roleLabel} · ${pluralSubcategories(row.subcategoryCount)}`
        : row.roleLabel;
  return `${identity} · ${categoryTypeLabel(category.type)} · ${categoryStateLabel(category)}`;
}

function CategoryListRow({
  row,
  categories,
  searching,
  onEdit,
  onActions,
}: {
  row: CategoryRow;
  categories: readonly CategoryView[];
  searching: boolean;
  onEdit: (category: CategoryView) => void;
  onActions: (category: CategoryView) => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  const { category } = row;
  const contextLine = rowContextLine(row, categories, searching);
  const accessibilityLabel = `${category.name}, ${contextLine}`;
  const rowText = (
    <>
      <AppText variant="heading">{category.name}</AppText>
      <AppText variant="caption">{contextLine}</AppText>
    </>
  );

  return (
    <View
      testID={`category-row-${category.id}`}
      style={{ marginLeft: row.indented ? theme.spacing.lg : 0 }}
    >
      <Card>
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            gap: theme.spacing.sm,
          }}
        >
          {category.archived ? (
            <View
              accessible
              accessibilityLabel={accessibilityLabel}
              style={{ flex: 1, gap: 2 }}
            >
              {rowText}
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={accessibilityLabel}
              accessibilityHint="Opens edit category"
              onPress={() => onEdit(category)}
              style={{
                flex: 1,
                minHeight: 44,
                justifyContent: "center",
                gap: 2,
              }}
            >
              {rowText}
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`More actions for ${category.name}`}
            onPress={() => onActions(category)}
            style={{
              minWidth: 44,
              minHeight: 44,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MaterialCommunityIcons
              name="dots-vertical"
              size={24}
              color={theme.colors.text}
              accessible={false}
            />
          </Pressable>
        </View>
      </Card>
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

function CategoryFilterSheet({
  visible,
  selectedFilter,
  onSelect,
  onClose,
}: {
  visible: boolean;
  selectedFilter: CategoryTypeFilter;
  onSelect: (typeFilter: CategoryTypeFilter) => void;
  onClose: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [reduceMotion, setReduceMotion] = useState(false);
  const headingRef = useRef<NativeViewRef>(null);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) {
        setReduceMotion(enabled);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (visible) {
      focusNode(headingRef.current);
    }
  }, [visible]);

  return (
    <Modal
      animationType={reduceMotion ? "none" : "slide"}
      transparent
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss category filter"
          onPress={onClose}
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(0,0,0,0.4)" },
          ]}
        />
        <View
          accessibilityViewIsModal
          style={{
            backgroundColor: theme.colors.background,
            borderTopLeftRadius: theme.radius.lg,
            borderTopRightRadius: theme.radius.lg,
            paddingTop: theme.spacing.lg,
            paddingBottom: Math.max(insets.bottom, theme.spacing.lg),
            paddingHorizontal: theme.spacing.lg,
            gap: theme.spacing.md,
          }}
        >
          <Row>
            <View
              ref={headingRef}
              accessible
              accessibilityRole="header"
              accessibilityLabel="Filter categories"
              style={{ flex: 1, minHeight: 44, justifyContent: "center" }}
            >
              <AppText variant="heading">Filter categories</AppText>
            </View>
            <Button label="Close" variant="secondary" onPress={onClose} />
          </Row>
          <View style={{ gap: theme.spacing.sm }}>
            {CATEGORY_FILTER_OPTIONS.map((option) => (
              <Choice
                key={option.id}
                label={option.name}
                selected={option.id === selectedFilter}
                onPress={() => onSelect(option.id as CategoryTypeFilter)}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function CategoriesScreen(): React.JSX.Element {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { repository, workspaceId, refreshToken, refresh } = useFinance();
  const { theme } = useTheme();
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const searchInputRef = useRef<React.ComponentRef<typeof Field>>(null);
  const [typeFilter, setTypeFilter] = useState<CategoryTypeFilter>("ALL");
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [actionCategoryId, setActionCategoryId] = useState<string | null>(null);

  const load = useCallback(
    () => repository.categories(workspaceId),
    [repository, workspaceId],
  );
  const { data, loading, error, retry } = useRepositoryData(load, refreshToken);

  const categories: readonly CategoryView[] = data ?? [];
  const initialLoading = loading && data === null;
  const showSearch = !error && !initialLoading && categories.length > 0;
  const searching = search.trim().length > 0;
  const rows: readonly CategoryRow[] = showSearch
    ? searchCategoryRows(categories, search, typeFilter)
    : [];
  const actionCategory =
    actionCategoryId === null
      ? null
      : (categories.find((category) => category.id === actionCategoryId) ??
        null);

  // Clearing the search keeps focus in the input so the user can type a new query.
  const clearSearch = (): void => {
    setSearch("");
    searchInputRef.current?.focus();
  };

  const showAllCategories = (): void => {
    setTypeFilter("ALL");
  };

  const openEditCategory = (category: CategoryView): void => {
    navigation.navigate("CategoryEditor", { categoryId: category.id });
  };

  const openCreateCategory = (): void => {
    navigation.navigate("CategoryEditor", {});
  };

  const openActions = (category: CategoryView): void => {
    setActionCategoryId(category.id);
  };

  const archiveCategory = async (category: CategoryView): Promise<void> => {
    await repository.archiveCategory(category.id);
  };

  const restoreCategory = async (category: CategoryView): Promise<void> => {
    await repository.unarchiveCategory(category.id);
  };

  const handleActionSuccess = (action: CategoryAction): void => {
    refresh();
    showToast(
      action === "archive" ? "Category archived" : "Category restored",
    );
  };

  const listHeader = (
    <View style={{ gap: theme.spacing.md }}>
      <AppText variant="caption">
        Manage income and expense categories on this device. Editing a seeded
        default is supported; category types stay fixed to preserve history.
      </AppText>

      <Button
        label="Add category"
        accessibilityLabel="Add a new category"
        onPress={openCreateCategory}
      />

      {initialLoading ? (
        <ActivityIndicator
          accessibilityLabel="Loading categories"
          style={{ margin: 24 }}
        />
      ) : null}

      {error ? (
        <Card>
          <EmptyState
            title="Categories unavailable"
            description={`${error} Your saved category data has not been changed.`}
          />
          <Button label="Retry loading categories" onPress={retry} />
        </Card>
      ) : null}

      {!initialLoading && !error && data !== null && categories.length === 0 ? (
        <EmptyState
          title="No categories"
          description="Create an income or expense category to organize future transactions."
        />
      ) : null}

      {showSearch && rows.length === 0 ? (
        <EmptyState
          title="No matching categories"
          description={
            searching
              ? "Try a different search or adjust the category filter."
              : "Show all categories to see every category."
          }
          action={
            <Row style={{ justifyContent: "center", flexWrap: "wrap" }}>
              {searching ? (
                <Button
                  label="Clear search"
                  variant="secondary"
                  onPress={clearSearch}
                />
              ) : null}
              {typeFilter !== "ALL" ? (
                <Button
                  label="Show all categories"
                  variant="secondary"
                  onPress={showAllCategories}
                />
              ) : null}
            </Row>
          }
        />
      ) : null}
    </View>
  );

  return (
    <Screen padded={false}>
      <View
        style={{
          flex: 1,
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.lg,
        }}
      >
        <WorkspaceHeader />
        {showSearch ? (
          <View style={{ marginBottom: theme.spacing.sm }}>
            <Field
              ref={searchInputRef}
              label="Search categories or parents"
              value={search}
              onChangeText={setSearch}
              placeholder="Search categories"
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
                        accessible={false}
                      />
                    </Pressable>
                  ) : null}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Filter categories, currently ${filterLabel(typeFilter)}`}
                    accessibilityState={{ selected: typeFilter !== "ALL" }}
                    onPress={() => setFilterSheetOpen(true)}
                    style={[
                      trailingIconButtonStyle,
                      typeFilter !== "ALL"
                        ? { backgroundColor: theme.colors.surfaceStrong }
                        : null,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={typeFilter !== "ALL" ? "filter" : "filter-outline"}
                      size={22}
                      color={
                        typeFilter !== "ALL"
                          ? theme.colors.primary
                          : theme.colors.muted
                      }
                      accessible={false}
                    />
                  </Pressable>
                </View>
              }
            />
          </View>
        ) : null}
        <FlatList
          testID="categories-list"
          style={{ flex: 1 }}
          data={rows}
          keyExtractor={(row) => row.category.id}
          renderItem={({ item }) => (
            <CategoryListRow
              row={item}
              categories={categories}
              searching={searching}
              onEdit={openEditCategory}
              onActions={openActions}
            />
          )}
          ListHeaderComponent={listHeader}
          contentContainerStyle={{
            paddingBottom: theme.spacing.xl,
            gap: theme.spacing.sm,
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        />
      </View>

      <CategoryFilterSheet
        visible={filterSheetOpen}
        selectedFilter={typeFilter}
        onSelect={(next) => {
          setTypeFilter(next);
          setFilterSheetOpen(false);
        }}
        onClose={() => setFilterSheetOpen(false)}
      />

      {actionCategory ? (
        <CategoryActionsSheet
          visible
          category={actionCategory}
          archiveBlockReason={archiveBlockReason(actionCategory, categories)}
          onClose={() => setActionCategoryId(null)}
          onArchive={archiveCategory}
          onRestore={restoreCategory}
          onActionSuccess={handleActionSuccess}
        />
      ) : null}
    </Screen>
  );
}
