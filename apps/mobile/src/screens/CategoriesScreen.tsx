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
  CATEGORY_ACTIVE_OPTIONS,
  CATEGORY_COLOR_OPTIONS,
  CATEGORY_FILTER_OPTIONS,
  CATEGORY_ICON_OPTIONS,
  CATEGORY_TYPE_OPTIONS,
  validateCategoryDetails,
  type CategoryDraft,
  type CategoryDraftErrors,
  type CategoryTypeFilter,
} from "../data/categories";
import type { CategoryView } from "../data/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";

function emptyDraft(): CategoryDraft {
  return {
    name: "",
    type: "EXPENSE",
    parentId: "",
    color: CATEGORY_COLOR_OPTIONS[0].id,
    icon: CATEGORY_ICON_OPTIONS[0].id,
    active: true,
  };
}

function categoryTypeLabel(type: CategoryView["type"]): string {
  return type === "INCOME" ? "Income" : "Expense";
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

  const saveCategory = async (): Promise<void> => {
    const result = validateCategoryDetails(draft);
    if (!result.valid) {
      setFieldErrors(result.errors);
      setFormError("Check the highlighted category details and try again.");
      return;
    }

    setSaving(true);
    setFormError("");
    setSuccessMessage("");
    try {
      if (editing === null) {
        await repository.createCategory({
          workspaceId,
          ...result.value,
        });
        setSuccessMessage("Category created and saved on this device.");
      } else {
        await repository.updateCategory({
          id: editing.id,
          ...result.value,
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

  const categories = data ?? [];
  const visibleCategories =
    typeFilter === "ALL"
      ? categories
      : categories.filter((category) => category.type === typeFilter);
  const parentOptions = [
    { id: "", name: "No parent category" },
    ...categories
      .filter(
        (category) =>
          category.id !== editing?.id &&
          category.type === draft.type &&
          !category.archived &&
          (category.active || category.id === draft.parentId),
      )
      .map(({ id, name }) => ({ id, name })),
  ];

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
        <WorkspaceHeader title="Categories" />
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
                  updateDraft("type", type as CategoryDraft["type"])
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
            <DropdownField
              label="Parent category"
              options={parentOptions}
              selectedId={draft.parentId}
              onSelect={(parentId) => updateDraft("parentId", parentId)}
            />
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

        {!loading && !error && visibleCategories.length === 0 ? (
          <EmptyState
            title="No categories"
            description="Create an income or expense category to organize future transactions."
          />
        ) : null}

        {visibleCategories.map((category) => {
          const parent = categories.find(
            (item) => item.id === category.parentId,
          );
          const stateLabel = category.archived
            ? "Archived"
            : category.active
              ? "Active"
              : "Inactive";
          return (
            <Card
              key={category.id}
              accessibilityLabel={`${category.name} ${categoryTypeLabel(category.type).toLowerCase()} category`}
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
                {categoryTypeLabel(category.type)} · {stateLabel}
              </AppText>
              <AppText variant="caption">
                Icon:{" "}
                {CATEGORY_ICON_OPTIONS.find(
                  (option) => option.id === category.icon,
                )?.name ?? category.icon ?? "Not selected"}
              </AppText>
              {parent ? (
                <AppText variant="caption">Parent: {parent.name}</AppText>
              ) : null}
              {category.archived ? (
                <AppText variant="caption">
                  Archived categories stay available for historical transaction
                  labels.
                </AppText>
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
                  <Button
                    label="Archive category"
                    variant="danger"
                    accessibilityLabel={`Archive ${category.name}`}
                    busy={archivingId === category.id}
                    onPress={() => confirmArchive(category)}
                  />
                </View>
              )}
            </Card>
          );
        })}
      </ScrollView>
    </Screen>
  );
}
