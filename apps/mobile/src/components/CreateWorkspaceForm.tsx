import { defaultWorkspaceDisplayFormats } from "@expense/domain";
import { AppText, Button, Field, useTheme } from "@expense/ui";
import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { Alert, View } from "react-native";
import { CurrencyPicker } from "./CurrencyPicker";

const DEFAULT_CURRENCY = "INR";

export interface CreateWorkspaceFormHandle {
  /** Same behaviour as tapping Cancel: closes a clean draft, asks before discarding a dirty one. */
  requestDismiss(): void;
}

export interface CreateWorkspaceFormProps {
  onCreate: (name: string, currency: string) => Promise<void>;
  onDone: () => void;
  onKeepEditing?: () => void;
  error?: string;
  saving?: boolean;
}

export const CreateWorkspaceForm = forwardRef<
  CreateWorkspaceFormHandle,
  CreateWorkspaceFormProps
>(function CreateWorkspaceForm(
  { onCreate, onDone, onKeepEditing, error, saving = false },
  ref,
): React.JSX.Element {
  const { theme } = useTheme();
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY);
  const [submitting, setSubmitting] = useState(false);
  // Synchronous guard: a second press before the state update renders must not call onCreate again.
  const submittingRef = useRef(false);

  const busy = saving || submitting;
  // Any edit to the name or a non-default currency counts as unsaved work.
  const dirty = name.trim() !== "" || currency !== DEFAULT_CURRENCY;

  const submit = async (): Promise<void> => {
    if (submittingRef.current || saving || name.trim() === "") return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await onCreate(name.trim(), currency);
    } catch {
      // The caller reports failures through the `error` prop; keep the draft so the user can retry.
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const reset = (): void => {
    setName("");
    setCurrency(DEFAULT_CURRENCY);
  };

  const dismiss = (): void => {
    if (busy) return;
    if (!dirty) {
      onDone();
      return;
    }
    Alert.alert(
      "Discard unsaved changes?",
      "The new workspace will not be created.",
      [
        { text: "Keep editing", style: "cancel", onPress: () => onKeepEditing?.() },
        {
          text: "Discard",
          style: "destructive",
          onPress: () => {
            reset();
            onDone();
          },
        },
      ],
    );
  };

  useImperativeHandle(ref, () => ({ requestDismiss: dismiss }), [dismiss]);

  const changeCurrency = (next: string): void => {
    if (!busy) setCurrency(next);
  };

  const canSave = !busy && name.trim() !== "";

  return (
    <View style={{ gap: theme.spacing.md }}>
      <Field
        label="Workspace name"
        accessibilityLabel="Workspace name"
        placeholder="For example, Household"
        value={name}
        onChangeText={setName}
        editable={!busy}
        autoCorrect={false}
      />
      <View style={{ gap: theme.spacing.sm }}>
        <AppText variant="caption" color={theme.colors.muted}>
          Reporting currency
        </AppText>
        <CurrencyPicker
          value={currency}
          numberFormat={defaultWorkspaceDisplayFormats(currency).numberFormat}
          onChange={changeCurrency}
        />
      </View>
      {error ? (
        <AppText variant="body" color={theme.colors.danger}>
          {error}
        </AppText>
      ) : null}
      <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Button
            label="Cancel"
            accessibilityLabel="Cancel"
            variant="secondary"
            disabled={busy}
            onPress={dismiss}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label="Save"
            accessibilityLabel="Save workspace"
            disabled={!canSave}
            busy={submitting}
            onPress={() => {
              void submit();
            }}
          />
        </View>
      </View>
    </View>
  );
});
