import {
  AppText,
  Button,
  Card,
  DropdownField,
  EmptyState,
  Field,
  Screen,
  useTheme,
  useToast,
} from "@expense/ui";
import { usePreventRemove } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Alert, ScrollView, View } from "react-native";
import {
  CATEGORY_ACTIVE_OPTIONS,
  CATEGORY_ICON_OPTIONS,
  CATEGORY_PLACEMENT_OPTIONS,
  CATEGORY_TYPE_OPTIONS,
  eligibleParentOptions,
  validateCategoryDetails,
} from "../data/categories";
import type {
  CategoryDraft,
  CategoryDraftErrors,
  CategoryPlacement,
  ValidCategoryDetails,
} from "../data/categories";
import type { CategoryView } from "../data/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";

type Props = NativeStackScreenProps<RootStackParamList, "CategoryEditor">;

function createDraft(): CategoryDraft {
  return {
    name: "",
    type: "EXPENSE",
    placement: "STANDALONE",
    parentId: "",
    icon: CATEGORY_ICON_OPTIONS[0].id,
    active: true,
  };
}

function draftFromCategory(category: CategoryView): CategoryDraft {
  return {
    name: category.name,
    type: category.type,
    placement: category.parentId === undefined ? "STANDALONE" : "SUBCATEGORY",
    parentId: category.parentId ?? "",
    icon: category.icon ?? CATEGORY_ICON_OPTIONS[0].id,
    active: category.active,
  };
}

function draftsMatch(left: CategoryDraft, right: CategoryDraft): boolean {
  return (
    left.name === right.name &&
    left.type === right.type &&
    left.placement === right.placement &&
    left.parentId === right.parentId &&
    left.icon === right.icon &&
    left.active === right.active
  );
}

function categoryTypeLabel(type: CategoryView["type"]): string {
  return type === "INCOME" ? "Income" : "Expense";
}

function pluralSubcategories(count: number): string {
  return `${count} subcategor${count === 1 ? "y" : "ies"}`;
}

export function CategoryEditorScreen({
  route,
  navigation,
}: Props): React.JSX.Element {
  const { repository, workspaceId, refreshToken, refresh } = useFinance();
  const { theme } = useTheme();
  const { showToast } = useToast();
  const categoryId = route.params.categoryId;
  const [draft, setDraft] = useState<CategoryDraft>(createDraft);
  const [initialDraft, setInitialDraft] = useState<CategoryDraft>(createDraft);
  const [existingId, setExistingId] = useState<string | null>(null);
  const [existingCategory, setExistingCategory] = useState<CategoryView | null>(
    null,
  );
  const [fieldErrors, setFieldErrors] = useState<CategoryDraftErrors>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [discarded, setDiscarded] = useState(false);
  // Synchronous flags so removals after save or discard are not re-guarded by
  // a render that has not committed yet (same pattern as BudgetEditorScreen).
  const leavingRef = useRef(false);
  const savedRef = useRef(false);
  const savingRef = useRef(false);
  const initialized = useRef(false);

  const load = useCallback(
    () => repository.categories(workspaceId),
    [repository, workspaceId],
  );
  const categoriesResult = useRepositoryData(load, refreshToken);
  const categories: readonly CategoryView[] = categoriesResult.data ?? [];

  useEffect(() => {
    if (
      initialized.current ||
      categoriesResult.loading ||
      categoriesResult.data === null
    ) {
      return;
    }
    if (categoryId) {
      const category = categoriesResult.data.find(
        (item) => item.id === categoryId,
      );
      if (category) {
        const next = draftFromCategory(category);
        setDraft(next);
        setInitialDraft(next);
        setExistingId(category.id);
        setExistingCategory(category);
      }
    }
    initialized.current = true;
  }, [categoryId, categoriesResult.data, categoriesResult.loading]);

  const dirty = !discarded && !draftsMatch(draft, initialDraft);

  const confirmDiscard = (onDiscard: () => void): void => {
    Alert.alert(
      "Discard unsaved changes?",
      "Your draft changes will be removed. The saved category will not be changed.",
      [
        { text: "Keep editing", style: "cancel" },
        {
          text: "Discard changes",
          style: "destructive",
          onPress: onDiscard,
        },
      ],
    );
  };

  usePreventRemove(dirty || saving, ({ data: removeData }) => {
    if (leavingRef.current || savedRef.current) {
      navigation.dispatch(removeData.action);
      return;
    }
    if (saving) return;
    confirmDiscard(() => {
      leavingRef.current = true;
      setDiscarded(true);
      navigation.dispatch(removeData.action);
    });
  });

  const requestClose = (): void => {
    if (saving) return;
    if (!dirty) {
      navigation.goBack();
      return;
    }
    confirmDiscard(() => {
      leavingRef.current = true;
      setDiscarded(true);
      navigation.goBack();
    });
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      title: categoryId ? "Edit category" : "New category",
    });
  }, [categoryId, navigation]);

  const updateDraft = <K extends keyof CategoryDraft>(
    key: K,
    value: CategoryDraft[K],
  ): void => {
    setDraft((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => {
      if (key !== "name" && key !== "parentId") return current;
      return { ...current, [key]: undefined };
    });
    setFormError("");
  };

  const chooseType = (type: CategoryDraft["type"]): void => {
    // A parent choice belongs to one type, so changing type clears it.
    setDraft((current) => ({ ...current, type, parentId: "" }));
    setFieldErrors({});
    setFormError("");
  };

  const choosePlacement = (placement: CategoryPlacement): void => {
    setDraft((current) => ({
      ...current,
      placement,
      parentId: placement === "STANDALONE" ? "" : current.parentId,
    }));
    setFieldErrors({});
    setFormError("");
  };

  const persistCategory = async (
    value: ValidCategoryDetails,
  ): Promise<void> => {
    if (savingRef.current || savedRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setFormError("");
    try {
      if (existingId === null) {
        await repository.createCategory({ workspaceId, ...value });
      } else {
        await repository.updateCategory({ id: existingId, ...value });
      }
      savedRef.current = true;
      leavingRef.current = true;
      setDiscarded(true);
      setInitialDraft(draft);
      refresh();
      showToast(existingId ? "Category updated" : "Category created");
      navigation.goBack();
    } catch (cause) {
      savingRef.current = false;
      setFormError(
        cause instanceof Error
          ? `${cause.message} Review the details and retry.`
          : "The category could not be saved. Check the details and retry.",
      );
    } finally {
      setSaving(false);
    }
  };

  const saveCategory = async (): Promise<void> => {
    if (savingRef.current || savedRef.current) return;
    const result = validateCategoryDetails(draft);
    if (!result.valid) {
      setFieldErrors(result.errors);
      setFormError("Check the highlighted category details and try again.");
      return;
    }

    if (
      existingCategory !== null &&
      result.value.parentId !== (existingCategory.parentId ?? "")
    ) {
      // Reparenting changes where the category appears; confirm before saving.
      const target =
        result.value.parentId === ""
          ? "a standalone category"
          : `under ${categories.find((item) => item.id === result.value.parentId)?.name ?? "the selected parent"}`;
      Alert.alert(
        `Move ${existingCategory.name}?`,
        `${existingCategory.name} will move to ${target}. Transaction history and its category labels stay unchanged.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Move category",
            onPress: () => void persistCategory(result.value),
          },
        ],
      );
      return;
    }

    await persistCategory(result.value);
  };

  const parentChoices = eligibleParentOptions({
    categories,
    type: draft.type,
    editingId: existingId,
    selectedParentId: draft.parentId,
  });
  const editingBlockers =
    existingId === null
      ? 0
      : categories.filter(
          (item) => item.parentId === existingId && !item.archived,
        ).length;

  if (categoryId && categoriesResult.loading) {
    return (
      <Screen padded>
        <AppText accessibilityRole="header" variant="heading">
          Loading category
        </AppText>
      </Screen>
    );
  }

  if (
    categoryId &&
    !categoriesResult.loading &&
    existingCategory === null
  ) {
    return (
      <Screen padded>
        {categoriesResult.error ? (
          <Card>
            <EmptyState
              title={categoriesResult.recovery?.title ?? "Category unavailable"}
              description={
                categoriesResult.recovery?.description ??
                "This category could not be loaded. Try again."
              }
              action={
                categoriesResult.recovery?.retryability === "non_retryable" ? (
                  <AppText variant="caption" color={theme.colors.muted}>
                    Restore a compatible backup
                  </AppText>
                ) : (
                  <Button
                    label="Try again"
                    onPress={categoriesResult.retry}
                  />
                )
              }
            />
            <Button
              label="Back to categories"
              onPress={() => navigation.goBack()}
            />
          </Card>
        ) : (
          <Card>
            <AppText variant="heading" accessibilityRole="header">
              Category unavailable
            </AppText>
            <AppText>
              This category is no longer available. Return to Manage categories
              and refresh.
            </AppText>
            <Button
              label="Back to categories"
              onPress={() => navigation.goBack()}
            />
          </Card>
        )}
      </Screen>
    );
  }

  if (existingCategory?.archived) {
    return (
      <Screen padded>
        <Card>
          <AppText variant="heading" accessibilityRole="header">
            Category archived
          </AppText>
          <AppText>
            This category is archived and cannot be edited. Restore it from
            Manage categories before making changes.
          </AppText>
          <Button
            label="Back to categories"
            onPress={() => navigation.goBack()}
          />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: theme.spacing.xl,
          gap: theme.spacing.md,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <Card
          accessibilityLabel={
            existingId ? "Edit category form" : "New category form"
          }
        >
          <Field
            label="Category name"
            value={draft.name}
            onChangeText={(value) => updateDraft("name", value)}
            placeholder="For example, Travel"
            maxLength={60}
            returnKeyType="next"
            {...(fieldErrors.name === undefined
              ? {}
              : { error: fieldErrors.name })}
          />
          {existingId === null ? (
            <DropdownField
              label="Category type"
              options={CATEGORY_TYPE_OPTIONS}
              selectedId={draft.type}
              onSelect={(type) => chooseType(type as CategoryDraft["type"])}
            />
          ) : (
            <View>
              <AppText variant="caption">Category type</AppText>
              <AppText>{categoryTypeLabel(draft.type)}</AppText>
              <AppText variant="caption">
                Type cannot be changed after creation, to preserve history.
              </AppText>
            </View>
          )}
          {editingBlockers > 0 ? (
            <AppText variant="caption">
              {`This category has ${pluralSubcategories(editingBlockers)}. Reparent or archive them before changing its placement.`}
            </AppText>
          ) : (
            <>
              <DropdownField
                label="Category placement"
                options={CATEGORY_PLACEMENT_OPTIONS}
                selectedId={draft.placement}
                onSelect={(placement) =>
                  choosePlacement(placement as CategoryPlacement)
                }
              />
              {draft.placement === "SUBCATEGORY" ? (
                parentChoices.length === 0 && draft.parentId === "" ? (
                  <AppText variant="caption" color={theme.colors.danger}>
                    {`No standalone ${draft.type.toLowerCase()} categories are available to be a parent. Create one first, or choose Standalone category.`}
                  </AppText>
                ) : (
                  <>
                    <DropdownField
                      label="Parent category"
                      options={parentChoices}
                      selectedId={draft.parentId}
                      emptyMessage="Choose a parent category"
                      onSelect={(parentId) => updateDraft("parentId", parentId)}
                    />
                    {fieldErrors.parentId ? (
                      <AppText
                        accessibilityRole="alert"
                        color={theme.colors.danger}
                      >
                        {fieldErrors.parentId}
                      </AppText>
                    ) : null}
                  </>
                )
              ) : null}
            </>
          )}
          <DropdownField
            label="Category icon"
            options={CATEGORY_ICON_OPTIONS}
            selectedId={draft.icon}
            onSelect={(icon) => updateDraft("icon", icon)}
          />
          <DropdownField
            label="Category activity"
            options={CATEGORY_ACTIVE_OPTIONS}
            selectedId={draft.active ? "active" : "inactive"}
            onSelect={(active) => updateDraft("active", active === "active")}
          />
          {formError ? (
            <AppText accessibilityRole="alert" color={theme.colors.danger}>
              {formError}
            </AppText>
          ) : null}
          <View style={{ gap: theme.spacing.sm }}>
            <Button
              label={existingId ? "Save category changes" : "Create category"}
              busy={saving}
              disabled={saving}
              onPress={() => void saveCategory()}
            />
            <Button
              label="Cancel"
              variant="secondary"
              disabled={saving}
              onPress={requestClose}
            />
          </View>
        </Card>
      </ScrollView>
    </Screen>
  );
}
