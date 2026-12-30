import {
  AppText,
  Button,
  Card,
  DropdownField,
  EmptyState,
  Field,
  Row,
  Screen,
  useTheme,
} from "@expense/ui";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, View } from "react-native";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import {
  archiveBlockReason,
  buildCategoryRows,
  CATEGORY_ACTIVE_OPTIONS,
  CATEGORY_COLOR_OPTIONS,
  CATEGORY_FILTER_OPTIONS,
  CATEGORY_ICON_OPTIONS,
  CATEGORY_PLACEMENT_OPTIONS,
  CATEGORY_TYPE_OPTIONS,
  eligibleParentOptions,
  validateCategoryDetails,
  type CategoryDraft,
  type CategoryDraftErrors,
  type CategoryPlacement,
  type CategoryRow,
  type CategoryTypeFilter,
  type ValidCategoryDetails,
} from "../data/categories";
import type { CategoryView } from "../data/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";

function emptyDraft(): CategoryDraft {
  return {
    name: "",
    type: "EXPENSE",
    placement: "STANDALONE",
    parentId: "",
    color: CATEGORY_COLOR_OPTIONS[0].id,
    icon: CATEGORY_ICON_OPTIONS[0].id,
    active: true,
  };
}

function categoryTypeLabel(type: CategoryView["type"]): string {
  return type === "INCOME" ? "Income" : "Expense";
}

function pluralSubcategories(count: number): string {
  return `${count} subcategor${count === 1 ? "y" : "ies"}`;
}

function rowSummary(row: CategoryRow): string {
  if (row.parentName !== null) {
    return `Subcategory of ${row.parentName}`;
  }
  if (row.subcategoryCount > 0) {
    return `${row.roleLabel} · ${pluralSubcategories(row.subcategoryCount)}`;
  }
  return row.roleLabel;
}

export function CategoriesScreen(): React.JSX.Element {
  const { repository, workspaceId, refreshToken, refresh } = useFinance();
  const { theme } = useTheme();
  const [typeFilter, setTypeFilter] = useState<CategoryTypeFilter>("ALL");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryView | null>(null);
  const [draft, setDraft] = useState<CategoryDraft>(emptyDraft);
  const [fieldErrors, setFieldErrors] = useState<CategoryDraftErrors>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [archiveError, setArchiveError] = useState<{
    categoryId: string;
    message: string;
  } | null>(null);
  const [archivingId, setArchivingId] = useState<string | null>(null);
  const [unarchivingId, setUnarchivingId] = useState<string | null>(null);
  const [unarchiveError, setUnarchiveError] = useState<{
    categoryId: string;
    message: string;
  } | null>(null);
  const [successMessage, setSuccessMessage] = useState("");

  const load = useCallback(
    () => repository.categories(workspaceId),
    [repository, workspaceId],
  );
  const { data, loading, error, retry } = useRepositoryData(load, refreshToken);

  const openCreateForm = (): void => {
    setEditing(null);
    setDraft(emptyDraft());
    setFieldErrors({});
    setFormError("");
    setSuccessMessage("");
    setFormOpen(true);
  };

  const openEditForm = (category: CategoryView): void => {
    setEditing(category);
    setDraft({
      name: category.name,
      type: category.type,
      placement: category.parentId === undefined ? "STANDALONE" : "SUBCATEGORY",
      parentId: category.parentId ?? "",
      color: category.color ?? CATEGORY_COLOR_OPTIONS[0].id,
      icon: category.icon ?? CATEGORY_ICON_OPTIONS[0].id,
      active: category.active,
    });
    setFieldErrors({});
    setFormError("");
    setSuccessMessage("");
    setFormOpen(true);
  };

  const closeForm = (): void => {
    setFormOpen(false);
    setEditing(null);
    setFieldErrors({});
    setFormError("");
  };

  const updateDraft = <K extends keyof CategoryDraft>(
    key: K,
    value: CategoryDraft[K],
  ): void => {
    setDraft((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: undefined }));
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

  const persistCategory = async (value: ValidCategoryDetails): Promise<void> => {
    setSaving(true);
    setFormError("");
    setSuccessMessage("");
    try {
      if (editing === null) {
        await repository.createCategory({
          workspaceId,
          ...value,
        });
        setSuccessMessage("Category created and saved on this device.");
      } else {
        await repository.updateCategory({
          id: editing.id,
          ...value,
        });
        setSuccessMessage("Category updated and saved on this device.");
      }
      closeForm();
      refresh();
    } catch (cause) {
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
    const result = validateCategoryDetails(draft);
    if (!result.valid) {
      setFieldErrors(result.errors);
      setFormError("Check the highlighted category details and try again.");
      return;
    }

    if (editing !== null && result.value.parentId !== (editing.parentId ?? "")) {
      // Reparenting changes where the category appears; confirm before saving.
      const target =
        result.value.parentId === ""
          ? "a standalone category"
          : `under ${categories.find((item) => item.id === result.value.parentId)?.name ?? "the selected parent"}`;
      Alert.alert(
        `Move ${editing.name}?`,
        `${editing.name} will move to ${target}. Transaction history and its category labels stay unchanged.`,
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

  const archive = async (category: CategoryView): Promise<void> => {
    setArchivingId(category.id);
    setArchiveError(null);
    setSuccessMessage("");
    try {
      await repository.archiveCategory(category.id);
      setSuccessMessage(
        `${category.name} archived. Historical transaction labels remain available.`,
      );
      refresh();
    } catch (cause) {
      setArchiveError({
        categoryId: category.id,
        message:
          cause instanceof Error
            ? cause.message
            : "The category could not be archived.",
      });
    } finally {
      setArchivingId(null);
    }
  };

  const confirmArchive = (category: CategoryView): void => {
    Alert.alert(
      `Archive ${category.name}?`,
      "The category will be hidden from new activity. Existing transaction history and its category label will remain unchanged.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive category",
          style: "destructive",
          onPress: () => void archive(category),
        },
      ],
    );
  };

  const unarchive = async (category: CategoryView): Promise<void> => {
    setUnarchivingId(category.id);
    setUnarchiveError(null);
    setSuccessMessage("");
    try {
      await repository.unarchiveCategory(category.id);
      setSuccessMessage(
        `${category.name} restored. It is available for new activity again.`,
      );
      refresh();
    } catch (cause) {
      setUnarchiveError({
        categoryId: category.id,
        message:
          cause instanceof Error
            ? cause.message
            : "The category could not be restored.",
      });
    } finally {
      setUnarchivingId(null);
    }
  };

  const confirmUnarchive = (category: CategoryView): void => {
    Alert.alert(
      `Restore ${category.name}?`,
      "The category will be available for new activity again. Historical transaction labels stay unchanged.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Restore category",
          onPress: () => void unarchive(category),
        },
      ],
    );
  };

  const categories = data ?? [];
  const rows = buildCategoryRows(categories, typeFilter);
  const parentChoices = eligibleParentOptions({
    categories,
    type: draft.type,
    editingId: editing?.id ?? null,
    selectedParentId: draft.parentId,
  });
  const editingBlockers =
    editing === null ? 0 : categories.filter((item) => item.parentId === editing.id && !item.archived).length;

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
        <WorkspaceHeader />
        <AppText variant="caption">
          Manage income and expense categories on this device. Editing a seeded
          default is supported; category types stay fixed to preserve history.
        </AppText>

        {successMessage ? (
          <AppText accessibilityRole="alert" color={theme.colors.primary}>
            {successMessage}
          </AppText>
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

        <Button
          label="Add category"
          accessibilityLabel="Add a new category"
          onPress={openCreateForm}
        />

        {formOpen ? (
          <Card
            accessibilityLabel={
              editing ? "Edit category form" : "New category form"
            }
          >
            <AppText variant="heading" accessibilityRole="header">
              {editing ? "Edit category" : "New category"}
            </AppText>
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
            {editing === null ? (
              <DropdownField
                label="Category type"
                options={CATEGORY_TYPE_OPTIONS}
                selectedId={draft.type}
                onSelect={(type) =>
                  chooseType(type as CategoryDraft["type"])
                }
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
                        onSelect={(parentId) =>
                          updateDraft("parentId", parentId)
                        }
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
              label="Category color"
              options={CATEGORY_COLOR_OPTIONS}
              selectedId={draft.color}
              onSelect={(color) => updateDraft("color", color)}
            />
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
                label={
                  editing ? "Save category changes" : "Create category"
                }
                busy={saving}
                onPress={() => void saveCategory()}
              />
              <Button
                label="Cancel"
                variant="secondary"
                disabled={saving}
                onPress={closeForm}
              />
            </View>
          </Card>
        ) : null}

        <DropdownField
          label="Show categories"
          options={CATEGORY_FILTER_OPTIONS}
          selectedId={typeFilter}
          onSelect={(type) => setTypeFilter(type as CategoryTypeFilter)}
        />

        {loading ? (
          <ActivityIndicator
            accessibilityLabel="Loading categories"
            style={{ margin: 24 }}
          />
        ) : null}

        {!loading && !error && rows.length === 0 ? (
          <EmptyState
            title="No categories"
            description="Create an income or expense category to organize future transactions."
          />
        ) : null}

        {rows.map((row) => {
          const { category } = row;
          const stateLabel = category.archived
            ? "Archived"
            : category.active
              ? "Active"
              : "Inactive";
          const blockReason = archiveBlockReason(category, categories);
          const roleLabel = row.roleLabel;
          return (
            <View
              key={category.id}
              style={{ marginLeft: row.indented ? theme.spacing.lg : 0 }}
            >
              <Card
                accessibilityLabel={`${category.name}, ${roleLabel}, ${categoryTypeLabel(category.type)}, ${stateLabel}`}
              >
                <Row>
                  <AppText variant="heading">{category.name}</AppText>
                  <View
                    accessibilityLabel={`Category color ${category.color ?? "not selected"}`}
                    accessible
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      backgroundColor: category.color ?? theme.colors.muted,
                    }}
                  />
                </Row>
                <AppText variant="caption">
                  {rowSummary(row)} · {categoryTypeLabel(category.type)} ·{" "}
                  {stateLabel}
                </AppText>
                <AppText variant="caption">
                  Icon:{" "}
                  {CATEGORY_ICON_OPTIONS.find(
                    (option) => option.id === category.icon,
                  )?.name ?? category.icon ?? "Not selected"}
                </AppText>
                {category.archived ? (
                  <View style={{ gap: theme.spacing.sm }}>
                    <AppText variant="caption">
                      Archived categories stay available for historical
                      transaction labels.
                    </AppText>
                    {unarchiveError?.categoryId === category.id ? (
                      <AppText
                        accessibilityRole="alert"
                        color={theme.colors.danger}
                      >
                        {unarchiveError.message} You can retry restoring this
                        category.
                      </AppText>
                    ) : null}
                    <Button
                      label="Restore category"
                      variant="secondary"
                      accessibilityLabel={`Restore ${category.name}`}
                      busy={unarchivingId === category.id}
                      onPress={() => confirmUnarchive(category)}
                    />
                  </View>
                ) : (
                  <View style={{ gap: theme.spacing.sm }}>
                    <Button
                      label="Edit category"
                      variant="secondary"
                      accessibilityLabel={`Edit ${category.name}`}
                      onPress={() => openEditForm(category)}
                    />
                    {archiveError?.categoryId === category.id ? (
                      <>
                        <AppText
                          accessibilityRole="alert"
                          color={theme.colors.danger}
                        >
                          {archiveError.message} You can retry archiving this
                          category.
                        </AppText>
                        <Button
                          label="Retry archive"
                          variant="danger"
                          onPress={() => confirmArchive(category)}
                        />
                      </>
                    ) : null}
                    {blockReason ? (
                      <AppText variant="caption">{blockReason}</AppText>
                    ) : null}
                    <Button
                      label="Archive category"
                      variant="danger"
                      accessibilityLabel={`Archive ${category.name}`}
                      disabled={blockReason !== null}
                      busy={archivingId === category.id}
                      onPress={() => confirmArchive(category)}
                    />
                  </View>
                )}
              </Card>
            </View>
          );
        })}
      </ScrollView>
    </Screen>
  );
}
