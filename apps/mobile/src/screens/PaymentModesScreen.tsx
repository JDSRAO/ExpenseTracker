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
  PAYMENT_MODE_ACTIVE_OPTIONS,
  type PaymentModeView,
  type PaymentModeDraft,
} from "../data/paymentModes";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";

function emptyDraft(): PaymentModeDraft {
  return {
    name: "",
    active: true,
  };
}

export function PaymentModesScreen(): React.JSX.Element {
  const { repository, workspaceId, refreshToken, refresh } = useFinance();
  const { theme } = useTheme();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentModeView | null>(null);
  const [draft, setDraft] = useState<PaymentModeDraft>(emptyDraft);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string }>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [archiveError, setArchiveError] = useState<{
    modeId: string;
    message: string;
  } | null>(null);
  const [archivingId, setArchivingId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [showFilter, setShowFilter] = useState<"all" | "active" | "inactive">("active");

  const load = useCallback(
    () => repository.paymentModes(workspaceId),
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

  const openEditForm = (mode: PaymentModeView): void => {
    setEditing(mode);
    setDraft({
      name: mode.name,
      active: mode.active,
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

  const updateDraft = <K extends keyof PaymentModeDraft>(
    key: K,
    value: PaymentModeDraft[K],
  ): void => {
    setDraft((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: undefined }));
    setFormError("");
  };

  const savePaymentMode = async (): Promise<void> => {
    if (draft.name.trim().length === 0) {
      setFieldErrors({ name: "Enter a payment mode name." });
      setFormError("Check the highlighted payment mode details and try again.");
      return;
    }

    setSaving(true);
    setFormError("");
    setSuccessMessage("");
    try {
      if (editing === null) {
        await repository.createPaymentMode({
          workspaceId,
          name: draft.name.trim(),
          active: draft.active,
        });
        setSuccessMessage("Payment mode created and saved on this device.");
      } else {
        await repository.updatePaymentMode({
          id: editing.id,
          name: draft.name.trim(),
          active: draft.active,
        });
        setSuccessMessage("Payment mode updated and saved on this device.");
      }
      closeForm();
      refresh();
    } catch (cause) {
      setFormError(
        cause instanceof Error
          ? `${cause.message} Review the details and retry.`
          : "The payment mode could not be saved. Check the details and retry.",
      );
    } finally {
      setSaving(false);
    }
  };

  const archive = async (mode: PaymentModeView): Promise<void> => {
    setArchivingId(mode.id);
    setArchiveError(null);
    setSuccessMessage("");
    try {
      await repository.archivePaymentMode(mode.id);
      setSuccessMessage(
        `${mode.name} archived. Historical transaction labels remain available.`,
      );
      refresh();
    } catch (cause) {
      setArchiveError({
        modeId: mode.id,
        message:
          cause instanceof Error
            ? cause.message
            : "The payment mode could not be archived.",
      });
    } finally {
      setArchivingId(null);
    }
  };

  const confirmArchive = (mode: PaymentModeView): void => {
    Alert.alert(
      `Archive ${mode.name}?`,
      "The payment mode will be hidden from new activity. Existing transaction history and its mode label will remain unchanged.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive payment mode",
          style: "destructive",
          onPress: () => void archive(mode),
        },
      ],
    );
  };

  const paymentModes = data ?? [];
  const visiblePaymentModes = paymentModes.filter((mode) => {
    if (mode.archived) return showFilter !== "inactive";
    if (showFilter === "active") return mode.active;
    if (showFilter === "inactive") return !mode.active;
    return true;
  });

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
        <WorkspaceHeader title="Payment modes" />
        <AppText variant="caption">
          Manage payment methods on this device. Modes are descriptive only and
          never affect accounting postings. Existing transaction history is retained.
        </AppText>

        {successMessage ? (
          <AppText accessibilityRole="alert" color={theme.colors.primary}>
            {successMessage}
          </AppText>
        ) : null}

        {archiveError ? (
          <AppText accessibilityRole="alert" color={theme.colors.danger}>
            {archiveError.message}
          </AppText>
        ) : null}

        {error ? (
          <Card>
            <EmptyState
              title="Payment modes unavailable"
              description={`${error} Your saved payment mode data has not been changed.`}
            />
            <Button label="Retry loading payment modes" onPress={retry} />
          </Card>
        ) : null}

        <Button
          label="Add payment mode"
          accessibilityLabel="Add payment mode"
          onPress={openCreateForm}
        />

        {formOpen ? (
          <Card
            accessibilityLabel={
              editing ? "Edit payment mode form" : "New payment mode form"
            }
          >
            <AppText variant="heading" accessibilityRole="header">
              {editing ? "Edit payment mode" : "New payment mode"}
            </AppText>
            <Field
              label="Name"
              value={draft.name}
              onChangeText={(value) => updateDraft("name", value)}
              placeholder="For example, Cash"
              maxLength={60}
              returnKeyType="next"
              {...(fieldErrors.name === undefined
                ? {}
                : { error: fieldErrors.name })}
            />
            <DropdownField
              label="Activity"
              options={PAYMENT_MODE_ACTIVE_OPTIONS}
              selectedId={draft.active ? "active" : "inactive"}
              onSelect={(active) =>
                updateDraft("active", active === "active")
              }
            />
            {formError ? (
              <AppText accessibilityRole="alert" color={theme.colors.danger}>
                {formError}
              </AppText>
            ) : null}
            <View style={{ gap: theme.spacing.sm }}>
              <Button
                label={
                  editing ? "Save payment mode changes" : "Create payment mode"
                }
                busy={saving}
                onPress={() => void savePaymentMode()}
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
          label="Show payment modes"
          options={[
            { id: "all", name: "All" },
            ...PAYMENT_MODE_ACTIVE_OPTIONS,
          ]}
          selectedId={showFilter}
          onSelect={(id) =>
            setShowFilter(id as "all" | "active" | "inactive")
          }
        />

        {loading ? (
          <ActivityIndicator
            accessibilityLabel="Loading payment modes"
            style={{ margin: 24 }}
          />
        ) : null}

        {!loading && visiblePaymentModes.length === 0 ? (
          <EmptyState
            title="No payment modes"
            description="Create a payment mode to select when entering transactions."
          />
        ) : null}

        {visiblePaymentModes.map((mode) => {
          const stateLabel = mode.archived
            ? "Archived"
            : mode.active
              ? "Active"
              : "Inactive";
          return (
            <Card
              key={mode.id}
              accessibilityLabel={`${mode.name} payment mode`}
            >
              <Row>
                <AppText variant="heading">{mode.name}</AppText>
              </Row>
              <AppText variant="caption">{stateLabel}</AppText>
              {mode.archived ? (
                <AppText variant="caption">
                  Archived payment modes stay available for historical transaction
                  labels.
                </AppText>
              ) : (
                <View style={{ gap: theme.spacing.sm }}>
                  <Button
                    label="Edit payment mode"
                    variant="secondary"
                    accessibilityLabel="Edit payment mode"
                    onPress={() => openEditForm(mode)}
                  />
                  {mode.active ? (
                    <Button
                      label="Archive payment mode"
                      variant="danger"
                      accessibilityLabel="Archive payment mode"
                      busy={archivingId === mode.id}
                      onPress={() => confirmArchive(mode)}
                    />
                  ) : (
                    <AppText variant="caption">
                      Inactive payment modes are retained for historical transactions
                      only and cannot be selected for new entries.
                    </AppText>
                  )}
                </View>
              )}
            </Card>
          );
        })}
      </ScrollView>
    </Screen>
  );
}
