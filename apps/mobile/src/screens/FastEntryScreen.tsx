import {
  AppText,
  Button,
  DropdownField,
  Field,
  Row,
  Screen,
  useTheme,
} from "@expense/ui";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as Crypto from "expo-crypto";
import { File } from "expo-file-system";
import {
  Alert,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { isReceiptAttachmentSizeAllowed, isSupportedReceiptAttachmentMimeType } from "@expense/import-export";
import { currencyScale } from "@expense/validation";
import type { EntryOption } from "../data/types";
import type { AllocationFormRow } from "./entryFormValidation";
import { formatMoney, formatMoneyInput } from "../data/money";
import { ExpoReceiptAttachmentStore } from "../data/receiptAttachmentStore";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";
import {
  dateAfterPickerChange,
  dateForFinancialDate,
  formatLocalFinancialDate,
  sortEntryOptionsAlphabetically,
  validCategoryId,
} from "./entryForm";
import {
  classifyEntryRepositoryError,
  firstInvalidEntryField,
  validateEntryForm,
  validateCardEntryForm,
  validateTransferForm,
  type EntryField,
  type EntryFieldErrors,
  validateSplitAllocations,
} from "./entryFormValidation";

type Props = NativeStackScreenProps<RootStackParamList, "FastEntry">;

type PendingReceipt = {
  readonly id: string;
  readonly fileName: string;
  readonly sourceUri: string;
  readonly contentType: string;
};

export function FastEntryScreen({ navigation, route }: Props): React.JSX.Element {
  const { theme } = useTheme();
  const { repository, workspaceId, refresh, workspace } = useFinance();
  const [type, setType] = useState<
    "expense" | "income" | "transfer" | "card-purchase" | "card-repayment"
  >("expense");
  const typeRef = useRef(type);
  const [amount, setAmount] = useState("");
  const [merchant, setMerchant] = useState("");
  const [date, setDate] = useState(() => formatLocalFinancialDate(new Date()));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerDraft, setDatePickerDraft] = useState(() =>
    dateForFinancialDate(date),
  );
  const [categoryId, setCategoryId] = useState("");
  const [splitEnabled, setSplitEnabled] = useState(false);
  const [allocations, setAllocations] = useState<readonly AllocationFormRow[]>([]);
  const allocationKeyRef = useRef(0);
  const [accountId, setAccountId] = useState("");
  const [cardAccountId, setCardAccountId] = useState("");
  const [paymentModeId, setPaymentModeId] = useState("");
  const [accounts, setAccounts] = useState<readonly EntryOption[]>([]);
  const [incomeCategories, setIncomeCategories] = useState<
    readonly EntryOption[]
  >([]);
  const [expenseCategories, setExpenseCategories] = useState<
    readonly EntryOption[]
  >([]);
  const [paymentModes, setPaymentModes] = useState<readonly EntryOption[]>([]);
  const [activePaymentModes, setActivePaymentModes] = useState<
    readonly EntryOption[]
  >([]);
  const [note, setNote] = useState("");
  const [generalError, setGeneralError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<EntryFieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [pendingReceipts, setPendingReceipts] = useState<readonly PendingReceipt[]>([]);
  const [attachmentLoading, setAttachmentLoading] = useState(false);
  const [attachmentError, setAttachmentError] = useState("");
  const [loadingOptions, setLoadingOptions] = useState(true);
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const fieldAnchors = useRef<
    Partial<Record<EntryField, React.ElementRef<typeof View>>>
  >({});
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [transfer, setTransfer] = useState<{
    sourceAccountId: string;
    destinationAccountId: string;
    transferRate: string;
    destinationAmount: string;
    feeAmount: string;
    feeExpenseCategoryId: string;
  }>({
    sourceAccountId: "",
    destinationAccountId: "",
    transferRate: "1",
    destinationAmount: "",
    feeAmount: "",
    feeExpenseCategoryId: "",
  });
  const [previewTransfer, setPreviewTransfer] = useState(false);
  const repeatDraft = route.params?.repeatDraft;
  const repeatAppliedRef = useRef(false);

  useEffect(() => {
    const showSubscription = Keyboard.addListener("keyboardDidShow", () =>
      setKeyboardVisible(true),
    );
    const hideSubscription = Keyboard.addListener("keyboardDidHide", () =>
      setKeyboardVisible(false),
    );
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const firstInvalidField = firstInvalidEntryField(fieldErrors);
  useEffect(() => {
    if (!firstInvalidField) return;
    if (keyboardVisible) {
      Keyboard.dismiss();
      return;
    }

    const anchor = fieldAnchors.current[firstInvalidField];
    const scrollView = scrollRef.current;
    if (!anchor || !scrollView) return;

    const frame = requestAnimationFrame(() => {
      anchor.measureLayout(
        scrollView,
        (_x, y) => scrollView.scrollTo({ y: Math.max(0, y - 16), animated: true }),
        () => undefined,
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [fieldErrors, firstInvalidField, keyboardVisible]);

  const loadOptions = useCallback(async () => {
    setLoadingOptions(true);
    try {
      const options = await repository.entryOptions(workspaceId);
      setAccounts(options.accounts);
      setIncomeCategories(options.incomeCategories);
      setExpenseCategories(options.expenseCategories);
      // Entry options are fetched from the active-mode repository contract.
      const activeModes = options.paymentModes.filter(
        (mode) => mode.active !== false,
      );
      setPaymentModes(activeModes);
      setActivePaymentModes(activeModes);
      setAccountId(options.accounts[0]?.id ?? "");
      setCardAccountId((current) =>
        options.accounts.some(
          (account) =>
            account.id === current &&
            account.accountType === "CREDIT_CARD" &&
            account.classification === "LIABILITY",
        )
          ? current
          : options.accounts.find(
              (account) =>
                account.accountType === "CREDIT_CARD" &&
                account.classification === "LIABILITY",
            )?.id ?? "",
      );
      setTransfer((current) => ({
        ...current,
        sourceAccountId: options.accounts
          .filter((account) => account.classification === "ASSET")
          .some(
          (account) => account.id === current.sourceAccountId,
        )
          ? current.sourceAccountId
          : options.accounts.find((account) => account.classification === "ASSET")?.id ?? "",
        destinationAccountId: options.accounts
          .filter((account) => account.classification === "ASSET")
          .some(
          (account) => account.id === current.destinationAccountId,
        )
          ? current.destinationAccountId
          : options.accounts
              .filter((account) => account.classification === "ASSET")
              .find(
              (account) => account.id !== (current.sourceAccountId || options.accounts.find((item) => item.classification === "ASSET")?.id),
            )?.id ?? "",
      }));
      setCategoryId(
        validCategoryId(
          "",
          typeRef.current === "income"
            ? options.incomeCategories
            : options.expenseCategories,
        ),
      );
      setPaymentModeId((current) =>
        activeModes.some((mode) => mode.id === current)
          ? current
          : activeModes[0]?.id ?? "",
      );
      if (repeatDraft && !repeatAppliedRef.current) {
        repeatAppliedRef.current = true;
        setType(repeatDraft.type);
        typeRef.current = repeatDraft.type;
        setAmount(formatMoneyInput(repeatDraft.amountMinor, repeatDraft.scale));
        setMerchant(repeatDraft.merchant);
        setDate(repeatDraft.date);
        setNote(repeatDraft.note);

        const repeatAccountAvailable =
          repeatDraft.account.status === "available" &&
          options.accounts.some(
            (account) =>
              account.id === repeatDraft.account.id &&
              account.active !== false,
          );
        setAccountId(repeatAccountAvailable ? repeatDraft.account.id : "");

        const repeatCategories =
          repeatDraft.type === "income"
            ? options.incomeCategories
            : options.expenseCategories;
        const repeatCategoryAvailable =
          repeatDraft.category.status === "available" &&
          repeatCategories.some(
            (category) =>
              category.id === repeatDraft.category.id &&
              category.active !== false,
          );
        setCategoryId(
          repeatCategoryAvailable
            ? repeatDraft.category.id
            : repeatCategories.find((category) => category.active !== false)?.id ?? "",
        );

        const repeatPaymentAvailable =
          repeatDraft.paymentMode.status === "available" &&
          activeModes.some((mode) => mode.id === repeatDraft.paymentMode.id);
        setPaymentModeId(
          repeatPaymentAvailable
            ? repeatDraft.paymentMode.id
            : activeModes[0]?.id ?? "",
        );

        if (repeatDraft.splitEnabled) {
          const nextAllocations = repeatDraft.allocations.map((allocation, index) => {
            const categoryAvailable =
              allocation.categoryStatus === "available" &&
              repeatCategories.some(
                (category) =>
                  category.id === allocation.categoryId &&
                  category.active !== false,
              );
            return {
              key: `repeat-allocation-${index}-${allocation.categoryId}`,
              categoryId: categoryAvailable
                ? allocation.categoryId
                : repeatCategories.find((category) => category.active !== false)?.id ?? "",
              amount: formatMoneyInput(allocation.amountMinor, repeatDraft.scale),
              ...(allocation.note === undefined ? {} : { note: allocation.note }),
            };
          });
          setSplitEnabled(true);
          setAllocations(nextAllocations);
        } else {
          setSplitEnabled(false);
          setAllocations([]);
        }
      }
    } catch (cause) {
      setGeneralError(
        cause instanceof Error
          ? cause.message
          : "Could not load entry choices.",
      );
    } finally {
      setLoadingOptions(false);
    }
  }, [repository, repeatDraft, workspaceId]);

  useEffect(() => {
    const unsubscribe = navigation.addListener("focus", () => {
      void loadOptions();
    });
    return unsubscribe;
  }, [loadOptions, navigation]);

  const activeCategories =
    type === "income"
      ? incomeCategories
      : type === "transfer"
      ? [] // transfers don't use categories
      : expenseCategories;
  const sortedCategories = useMemo(
    () => sortEntryOptionsAlphabetically(activeCategories),
    [activeCategories],
  );
  const sortedFeeCategories = useMemo(
    () => sortEntryOptionsAlphabetically(expenseCategories),
    [expenseCategories],
  );
  const sortedAccounts = useMemo(
    () => sortEntryOptionsAlphabetically(accounts),
    [accounts],
  );
  const sortedCardAccounts = useMemo(
    () =>
      sortEntryOptionsAlphabetically(
        accounts.filter(
          (account) =>
            account.accountType === "CREDIT_CARD" &&
            account.classification === "LIABILITY",
        ),
      ),
    [accounts],
  );
  const sortedAssetAccounts = useMemo(
    () =>
      sortEntryOptionsAlphabetically(
        accounts.filter((account) => account.classification === "ASSET"),
      ),
    [accounts],
  );
  const sortedTransferAccounts = useMemo(
    () =>
      sortEntryOptionsAlphabetically(
        accounts.filter((account) => account.classification === "ASSET"),
      ),
    [accounts],
  );
  const sortedPaymentModes = useMemo(
    () => sortEntryOptionsAlphabetically(activePaymentModes),
    [activePaymentModes],
  );
  const splitPreview = useMemo(
    () =>
      splitEnabled && type !== "transfer"
        ? validateSplitAllocations({
            amount,
            currency: workspace.currency,
            scale: currencyScale(workspace.currency),
            categoryType:
              type === "income"
                ? "income"
                : "expense",
            categories: activeCategories,
            allocations,
          })
        : undefined,
    [
      activeCategories,
      allocations,
      amount,
      splitEnabled,
      type,
      workspace.currency,
    ],
  );
  const transferSource = accounts.find(
    (account) => account.id === transfer.sourceAccountId,
  );
  const transferDestination = accounts.find(
    (account) => account.id === transfer.destinationAccountId,
  );
  const crossCurrency =
    transferSource?.currency !== undefined &&
    transferDestination?.currency !== undefined &&
    transferSource.currency !== transferDestination.currency;

  const stagePickedReceipt = (uri: string, fileName: string, contentType: string): void => {
    setAttachmentError("");
    try {
      if (!isSupportedReceiptAttachmentMimeType(contentType)) {
        setAttachmentError("Unsupported receipt type. Choose a JPEG, PNG, HEIC, HEIF, or PDF.");
        return;
      }
      const source = new File(uri);
      if (!source.exists) {
        setAttachmentError("The selected receipt is unavailable. Choose it again.");
        return;
      }
      if (!isReceiptAttachmentSizeAllowed(source.size)) {
        setAttachmentError("Receipt attachment exceeds the 25 MiB limit.");
        return;
      }
      setPendingReceipts((current) => [
        ...current,
        {
          id: Crypto.randomUUID(),
          fileName,
          sourceUri: uri,
          contentType,
        },
      ]);
    } catch (cause) {
      setAttachmentError(
        cause instanceof Error
          ? cause.message
          : "The selected receipt could not be added.",
      );
    }
  };

  const addFromCamera = async (): Promise<void> => {
    setAttachmentLoading(true);
    setAttachmentError("");
    try {
      const ImagePicker = await import("expo-image-picker");
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setAttachmentError("Camera permission was denied. Enable it in device settings, then try again.");
        return;
      }
      const picked = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.9,
        allowsEditing: false,
      });
      if (picked.canceled) return;
      const asset = picked.assets[0];
      if (asset) {
        stagePickedReceipt(
          asset.uri,
          asset.fileName ?? `camera-${Date.now()}.jpg`,
          asset.mimeType ?? "image/jpeg",
        );
      }
    } catch (cause) {
      setAttachmentError(
        cause instanceof Error ? cause.message : "The camera could not open.",
      );
    } finally {
      setAttachmentLoading(false);
    }
  };

  const addFromPhotoLibrary = async (): Promise<void> => {
    setAttachmentLoading(true);
    setAttachmentError("");
    try {
      const ImagePicker = await import("expo-image-picker");
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setAttachmentError("Photo library permission was denied. Enable it in device settings, then try again.");
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.9,
        allowsMultipleSelection: false,
      });
      if (picked.canceled) return;
      const asset = picked.assets[0];
      if (asset) {
        stagePickedReceipt(
          asset.uri,
          asset.fileName ?? `photo-${Date.now()}.jpg`,
          asset.mimeType ?? "image/jpeg",
        );
      }
    } catch (cause) {
      setAttachmentError(
        cause instanceof Error ? cause.message : "The photo library could not open.",
      );
    } finally {
      setAttachmentLoading(false);
    }
  };

  const addFromDocument = async (): Promise<void> => {
    setAttachmentLoading(true);
    setAttachmentError("");
    try {
      const DocumentPicker = await import("expo-document-picker");
      const picked = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "image/jpeg", "image/png", "image/heic", "image/heif"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled) return;
      const asset = picked.assets[0];
      if (asset) {
        stagePickedReceipt(
          asset.uri,
          asset.name,
          asset.mimeType ??
            (asset.name.toLowerCase().endsWith(".pdf")
              ? "application/pdf"
              : "application/octet-stream"),
        );
      }
    } catch (cause) {
      setAttachmentError(
        cause instanceof Error ? cause.message : "The document picker could not open.",
      );
    } finally {
      setAttachmentLoading(false);
    }
  };

  const attachPendingReceipts = async (transactionId: string): Promise<string | null> => {
    if (pendingReceipts.length === 0) return null;
    const store = new ExpoReceiptAttachmentStore();
    const failures: string[] = [];
    for (const receipt of pendingReceipts) {
      try {
        const attachment = await store.persist({
          id: receipt.id,
          workspaceId,
          transactionId,
          fileName: receipt.fileName,
          sourceUri: receipt.sourceUri,
          contentType: receipt.contentType,
        });
        await repository.upsertTransactionAttachment(attachment);
      } catch (cause) {
        failures.push(
          `${receipt.fileName}: ${
            cause instanceof Error
              ? cause.message
              : "The receipt could not be stored."
          }`,
        );
      }
    }
    setPendingReceipts([]);
    return failures.length > 0
      ? `Transaction saved, but ${failures.join(" ")}`
      : null;
  };

  const submit = async (): Promise<void> => {
    setGeneralError("");
    if (type === "card-purchase" || type === "card-repayment") {
      const direction = type === "card-purchase" ? "purchase" : "repayment";
      const selectedCard = accounts.find(
        (account) => account.id === cardAccountId,
      );
      const validation = validateCardEntryForm(
        {
          direction,
          amount,
          currency: workspace.currency,
          scale: currencyScale(workspace.currency),
          merchant,
          date,
          categoryId,
          cardAccountId,
          fundingAccountId: accountId,
          accounts,
          categories: expenseCategories,
        },
        direction === "repayment" ? selectedCard?.outstandingMinor : undefined,
      );
      setFieldErrors(validation.errors);
      if (firstInvalidEntryField(validation.errors)) {
        Keyboard.dismiss();
        return;
      }
      if (validation.amountMinor === undefined) return;

      Alert.alert(
        direction === "purchase"
          ? "Post card purchase?"
          : "Post card repayment?",
        direction === "purchase"
          ? "This adds expense and card liability activity in one offline posting."
          : `This reduces the selected card liability from ${selectedCard?.outstandingLabel ?? "the ledger balance"} using the selected payment account. It is not another expense.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: direction === "purchase" ? "Post purchase" : "Post repayment",
            onPress: () => {
              setSaving(true);
              void repository
                .addTransaction({
                  workspaceId,
                  type,
                  amountMinor: validation.amountMinor!,
                  currency: workspace.currency,
                  scale: currencyScale(workspace.currency),
                  merchant,
                  date,
                  categoryId,
                  accountId: direction === "purchase" ? cardAccountId : accountId,
                  cardLiabilityAccountId: cardAccountId,
                  paymentModeId: "",
                  note,
                  ...(direction === "purchase"
                    ? {
                        splits: [
                          {
                            categoryId,
                            amountMinor: validation.amountMinor!,
                          },
                        ],
                      }
                    : {}),
                })
                .then(async (transaction) => {
                  const receiptAttachmentError = await attachPendingReceipts(transaction.id);
                  refresh();
                  navigation.replace("TransactionDetail", {
                    transactionId: transaction.id,
                    ...(receiptAttachmentError
                      ? { receiptAttachmentError }
                      : {}),
                  });
                })
                .catch((cause: unknown) => {
                  const failure = classifyEntryRepositoryError(cause);
                  if (failure.kind === "field") {
                    setFieldErrors(failure.errors);
                    setGeneralError("");
                    Keyboard.dismiss();
                  } else {
                    setFieldErrors({});
                    setGeneralError(failure.message);
                  }
                })
                .finally(() => setSaving(false));
            },
          },
        ],
      );
      return;
    }
    // Transfer-specific validation and handling
    if (type === "transfer") {
      const validation = validateTransferForm({
        amount,
        merchant,
        date,
        sourceAccountId: transfer.sourceAccountId,
        destinationAccountId: transfer.destinationAccountId,
        transferRate: transfer.transferRate,
        destinationAmount: transfer.destinationAmount,
        feeAmount: transfer.feeAmount,
        feeExpenseCategoryId: transfer.feeExpenseCategoryId,
        accounts,
        expenseCategories,
      });
      setFieldErrors(validation.errors);
      if (firstInvalidEntryField(validation.errors)) {
        Keyboard.dismiss();
        return;
      }
      if (
        validation.amountMinor === undefined ||
        validation.destinationAmountMinor === undefined
      )
        return;

      setSaving(true);
      try {
        const transaction = await repository.addTransaction({
          workspaceId,
          type: "transfer" as const,
          amountMinor: validation.amountMinor,
          currency: transferSource!.currency!,
          scale: transferSource!.scale!,
          merchant,
          date,
          categoryId: "",
          accountId: transfer.sourceAccountId,
          paymentModeId: "",
          note,
          sourceAccountId: transfer.sourceAccountId,
          destinationAccountId: transfer.destinationAccountId,
          ...(crossCurrency ? { transferRate: transfer.transferRate } : {}),
          destinationAmountMinor: validation.destinationAmountMinor,
          ...(validation.feeAmountMinor === undefined
            ? {}
            : {
                feeAmountMinor: validation.feeAmountMinor,
                feePayingAccountId: transfer.sourceAccountId,
                feeExpenseAccountId: transfer.feeExpenseCategoryId,
              }),
        });
        setPreviewTransfer(false);
        const receiptAttachmentError = await attachPendingReceipts(transaction.id);
        refresh();
        navigation.replace("TransactionDetail", {
          transactionId: transaction.id,
          ...(receiptAttachmentError ? { receiptAttachmentError } : {}),
        });
      } catch (cause) {
        const failure = classifyEntryRepositoryError(cause);
        if (failure.kind === "field") {
          setFieldErrors(failure.errors);
          setGeneralError("");
          Keyboard.dismiss();
        } else {
          setFieldErrors({});
          setGeneralError(failure.message);
        }
      } finally {
        setSaving(false);
      }
      return;
    }

    const validation = validateEntryForm({
      amount,
      currency: workspace.currency,
      scale: currencyScale(workspace.currency),
      merchant,
      date,
      categoryId,
      accountId,
      paymentModeId,
      categories: activeCategories,
      accounts,
      paymentModes,
      splitEnabled,
      splitCategoryType: type,
      allocations,
    });
    setFieldErrors(validation.errors);
    if (firstInvalidEntryField(validation.errors)) {
      Keyboard.dismiss();
      return;
    }
    if (validation.amountMinor === undefined) return;

    setSaving(true);
    try {
      const transaction = await repository.addTransaction({
        workspaceId,
        type,
        amountMinor: validation.amountMinor,
        currency: workspace.currency,
        scale: currencyScale(workspace.currency),
        merchant,
        date,
        categoryId,
        accountId,
        paymentModeId,
        note,
        ...(splitEnabled && validation.splits
          ? { splits: validation.splits }
          : {}),
      });
      const receiptAttachmentError = await attachPendingReceipts(transaction.id);
      refresh();
      navigation.replace("TransactionDetail", {
        transactionId: transaction.id,
        ...(receiptAttachmentError ? { receiptAttachmentError } : {}),
      });
    } catch (cause) {
      const failure = classifyEntryRepositoryError(cause);
      if (failure.kind === "field") {
        setFieldErrors(failure.errors);
        setGeneralError("");
        Keyboard.dismiss();
      } else {
        setFieldErrors({});
        setGeneralError(failure.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const changeType = (
    nextType:
      | "expense"
      | "income"
      | "transfer"
      | "card-purchase"
      | "card-repayment",
  ): void => {
    const categories =
      nextType === "income"
        ? incomeCategories
        : nextType === "transfer"
        ? [] // transfers don't use categories
        : expenseCategories;
    typeRef.current = nextType;
    setType(nextType);
    setSplitEnabled(false);
    setAllocations([]);
    setCategoryId((current) => validCategoryId(current, categories));
    // When switching away from transfer, reset transfer fields
    if (nextType !== "transfer") {
      setTransfer({
        sourceAccountId: "",
        destinationAccountId: "",
        transferRate: "1",
        destinationAmount: "",
        feeAmount: "",
        feeExpenseCategoryId: "",
      });
    }
  };

  const openDatePicker = (): void => {
    setDatePickerDraft(dateForFinancialDate(date));
    setShowDatePicker(true);
  };

  const handleDatePickerChange = (
    eventType: string,
    selectedDate?: Date,
  ): void => {
    if (Platform.OS === "ios") {
      if (eventType === "set" && selectedDate) {
        setDatePickerDraft(selectedDate);
      }
      return;
    }
    setShowDatePicker(false);
    setDate(dateAfterPickerChange(date, eventType, selectedDate));
  };

  const setFieldAnchor = (
    field: EntryField,
    node: React.ElementRef<typeof View> | null,
  ): void => {
    if (node) fieldAnchors.current[field] = node;
    else delete fieldAnchors.current[field];
  };

  return (
    <Screen padded={false}>
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: 64 }}
      >
        <AppText variant="title" accessibilityRole="header">
          Fast transaction entry
        </AppText>
        <AppText variant="caption">
          The transaction and balanced journal are posted together in one local
          SQLite transaction.
        </AppText>
        {repeatDraft ? (
          <View
            accessibilityLabel="Repeat draft"
            style={{
              borderWidth: 1,
              borderColor: theme.colors.border,
              borderRadius: theme.radius.md,
              padding: theme.spacing.md,
              gap: theme.spacing.sm,
            }}
          >
            <AppText variant="heading" accessibilityRole="header">
              Creating a new transaction
            </AppText>
            <AppText variant="caption">
              Values come from the previous entry and can be edited. Review and save before this new transaction is posted.
            </AppText>
            {[
              repeatDraft.account.status !== "available" ? "account" : null,
              repeatDraft.category.status !== "available" ? "category" : null,
              repeatDraft.paymentMode.status !== "available" ? "payment mode" : null,
              ...repeatDraft.allocations
                .filter((allocation) => allocation.categoryStatus !== "available")
                .map(() => "split category"),
            ].filter((value, index, values): value is string => value !== null && values.indexOf(value) === index).length > 0 ? (
              <AppText accessibilityRole="alert" color={theme.colors.danger}>
                A previous selection is unavailable. Replace the missing or archived{" "}
                {[
                  repeatDraft.account.status !== "available" ? "account" : null,
                  repeatDraft.category.status !== "available" ? "category" : null,
                  repeatDraft.paymentMode.status !== "available" ? "payment mode" : null,
                  ...repeatDraft.allocations
                    .filter((allocation) => allocation.categoryStatus !== "available")
                    .map(() => "split category"),
                ].filter((value, index, values): value is string => value !== null && values.indexOf(value) === index).join(", ")} before saving.
              </AppText>
            ) : null}
          </View>
        ) : null}
        <Row style={{ marginVertical: 16, justifyContent: "flex-start" }}>
          <Choice
            selected={type === "expense"}
            label="Expense"
            onPress={() => changeType("expense")}
          />
          <Choice
            selected={type === "income"}
            label="Income"
            onPress={() => changeType("income")}
          />
          <Choice
            selected={type === "transfer"}
            label="Transfer"
            onPress={() => changeType("transfer")}
          />
          <Choice
            selected={type === "card-purchase"}
            label="Card purchase"
            onPress={() => changeType("card-purchase")}
          />
          <Choice
            selected={type === "card-repayment"}
            label="Card repayment"
            onPress={() => changeType("card-repayment")}
          />
        </Row>
        <View
          ref={(node) => setFieldAnchor("amount", node)}
          collapsable={false}
        >
          <Field
            label={
              type === "transfer"
                ? `Source amount (${transferSource?.currency ?? "account currency"})`
                : `Amount (${workspace.currency})`
            }
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0.00"
            {...(fieldErrors.amount
              ? {
                  error: fieldErrors.amount,
                  accessibilityHint: fieldErrors.amount,
                }
              : {})}
          />
        </View>
        <View
          ref={(node) => setFieldAnchor("merchant", node)}
          collapsable={false}
        >
          <Field
            label="Description or merchant"
            value={merchant}
            onChangeText={setMerchant}
            autoCapitalize="sentences"
            {...(fieldErrors.merchant
              ? {
                  error: fieldErrors.merchant,
                  accessibilityHint: fieldErrors.merchant,
                }
              : {})}
          />
        </View>
        <View
          ref={(node) => setFieldAnchor("date", node)}
          collapsable={false}
        >
          <ViewDateControl
            date={date}
            onOpen={openDatePicker}
            expanded={showDatePicker}
            error={fieldErrors.date}
          />
          <InlineFieldError message={fieldErrors.date} />
        </View>
        {showDatePicker && Platform.OS === "ios" ? (
          <Modal
            animationType="slide"
            presentationStyle="pageSheet"
            visible
            onRequestClose={() => setShowDatePicker(false)}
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
                  onPress={() => setShowDatePicker(false)}
                />
                <Button
                  label="Done"
                  onPress={() => {
                    setDate(formatLocalFinancialDate(datePickerDraft));
                    setShowDatePicker(false);
                  }}
                />
              </Row>
              <DateTimePicker
                mode="date"
                display="spinner"
                value={datePickerDraft}
                onChange={(event, selectedDate) =>
                  handleDatePickerChange(event.type, selectedDate)
                }
              />
            </View>
          </Modal>
        ) : showDatePicker ? (
          <DateTimePicker
            mode="date"
            display="default"
            value={dateForFinancialDate(date)}
            onChange={(event, selectedDate) =>
              handleDatePickerChange(event.type, selectedDate)
            }
          />
        ) : null}
        {type !== "transfer" &&
        type !== "card-purchase" &&
        type !== "card-repayment" ? (
          <>
        <View
          ref={(node) =>
            setFieldAnchor(splitEnabled ? "allocations" : "category", node)
          }
          collapsable={false}
        >
          <Button
            label={splitEnabled ? "Use one category" : "Split across categories"}
            variant="secondary"
            disabled={loadingOptions || sortedCategories.length === 0}
            onPress={() => {
              if (splitEnabled) {
                setSplitEnabled(false);
              } else {
                allocationKeyRef.current += 1;
                setAllocations([
                  {
                    key: `allocation-${allocationKeyRef.current}`,
                    categoryId: categoryId || sortedCategories[0]?.id || "",
                    amount: "",
                  },
                ]);
                setSplitEnabled(true);
              }
            }}
          />
          {loadingOptions ? (
            <AppText variant="caption">Loading categories…</AppText>
          ) : sortedCategories.length === 0 ? (
            <AppText variant="caption">
              Split entry is unavailable because no {type} categories are available.
            </AppText>
          ) : null}
          {!splitEnabled ? (
            <>
              <View style={{ marginTop: theme.spacing.md }}>
                <DropdownField
                  label="Category"
                  options={sortedCategories}
                  selectedId={categoryId}
                  onSelect={setCategoryId}
                  disabled={loadingOptions}
                  emptyMessage={
                    loadingOptions
                      ? "Loading categories…"
                      : "No categories available."
                  }
                />
              </View>
              <InlineFieldError message={fieldErrors.category} />
            </>
          ) : (
            <View style={{ marginTop: theme.spacing.md }}>
              {allocations.map((allocation, index) => (
                <View
                  key={allocation.key}
                  style={{
                    marginBottom: theme.spacing.md,
                    padding: theme.spacing.md,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    borderRadius: theme.radius.md,
                    backgroundColor: theme.colors.surface,
                  }}
                >
                  <DropdownField
                    label={`Allocation ${index + 1} category`}
                    options={sortedCategories}
                    selectedId={allocation.categoryId}
                    onSelect={(categoryId) =>
                      setAllocations((current) =>
                        current.map((row) =>
                          row.key === allocation.key
                            ? { ...row, categoryId }
                            : row,
                        ),
                      )
                    }
                    disabled={loadingOptions}
                    emptyMessage={`No ${type} categories available.`}
                  />
                  <Field
                    label={`Allocation ${index + 1} amount (${workspace.currency})`}
                    value={allocation.amount}
                    onChangeText={(value) =>
                      setAllocations((current) =>
                        current.map((row) =>
                          row.key === allocation.key
                            ? { ...row, amount: value }
                            : row,
                        ),
                      )
                    }
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    accessibilityHint="Enter an exact amount in the transaction currency."
                  />
                  <Field
                    label={`Allocation ${index + 1} note (optional)`}
                    value={allocation.note ?? ""}
                    onChangeText={(value) =>
                      setAllocations((current) =>
                        current.map((row) =>
                          row.key === allocation.key
                            ? { ...row, note: value }
                            : row,
                        ),
                      )
                    }
                    multiline
                  />
                  <Button
                    label={`Remove allocation ${index + 1}`}
                    variant="danger"
                    disabled={allocations.length === 1}
                    onPress={() =>
                      setAllocations((current) =>
                        current.filter((row) => row.key !== allocation.key),
                      )
                    }
                  />
                </View>
              ))}
              {allocations.length === 1 ? (
                <AppText variant="caption">
                  At least one allocation is required; add another to remove this one.
                </AppText>
              ) : null}
              <Button
                label="Add allocation"
                variant="secondary"
                disabled={sortedCategories.length === 0}
                onPress={() => {
                  allocationKeyRef.current += 1;
                  setAllocations((current) => [
                    ...current,
                    {
                      key: `allocation-${allocationKeyRef.current}`,
                      categoryId: sortedCategories[0]?.id ?? "",
                      amount: "",
                    },
                  ]);
                }}
              />
              {splitPreview?.remainingMinor !== undefined ? (
                <Text
                  accessibilityLiveRegion="polite"
                  style={{
                    color:
                      splitPreview.remainingMinor === 0
                        ? theme.colors.success
                        : splitPreview.remainingMinor > 0
                          ? theme.colors.primary
                          : theme.colors.danger,
                    marginTop: theme.spacing.md,
                  }}
                >
                  {splitPreview.remainingMinor === 0
                    ? "Fully allocated"
                    : splitPreview.remainingMinor > 0
                      ? `Remaining: ${formatMoney(
                          splitPreview.remainingMinor,
                          workspace.currency,
                          currencyScale(workspace.currency),
                        )}`
                      : `Over allocated: ${formatMoney(
                          splitPreview.remainingMinor,
                          workspace.currency,
                          currencyScale(workspace.currency),
                        )}`}
                </Text>
              ) : (
                <Text
                  accessibilityLiveRegion="polite"
                  style={{ color: theme.colors.muted, marginTop: theme.spacing.md }}
                >
                  Enter the parent amount and allocation amounts.
                </Text>
              )}
              <InlineFieldError message={fieldErrors.allocations} />
            </View>
          )}
        </View>
        <View
          ref={(node) => setFieldAnchor("account", node)}
          collapsable={false}
        >
          <DropdownField
            label="Account"
            options={sortedAccounts}
            selectedId={accountId}
            onSelect={setAccountId}
            disabled={loadingOptions}
            emptyMessage={
              loadingOptions ? "Loading accounts…" : "No accounts available."
            }
          />
          <InlineFieldError message={fieldErrors.account} />
        </View>
        <View
          ref={(node) => setFieldAnchor("paymentMode", node)}
          collapsable={false}
        >
          <DropdownField
            label="Payment mode"
            options={sortedPaymentModes}
            selectedId={paymentModeId}
            onSelect={setPaymentModeId}
            disabled={loadingOptions}
            emptyMessage={
              loadingOptions
                ? "Loading payment modes…"
                : activePaymentModes.length === 0
                  ? "No payment modes available."
                  : "No active payment modes available. Add a payment mode first."
            }
          />
          <InlineFieldError message={fieldErrors.paymentMode} />
        </View>
          </>
        ) : null}
        {type === "card-purchase" || type === "card-repayment" ? (
          <View style={{ gap: theme.spacing.sm }}>
            <DropdownField
              label="Credit card liability"
              options={sortedCardAccounts}
              selectedId={cardAccountId}
              onSelect={setCardAccountId}
              disabled={loadingOptions}
              emptyMessage={
                loadingOptions
                  ? "Loading credit cards…"
                  : "No credit-card liability accounts available."
              }
            />
            <InlineFieldError message={fieldErrors.cardAccount} />
            {type === "card-repayment" ? (
              <>
                {(() => {
                  const card = accounts.find(
                    (account) => account.id === cardAccountId,
                  );
                  return card?.outstandingLabel ? (
                    <AppText>
                      Outstanding liability: {card.outstandingLabel}
                    </AppText>
                  ) : (
                    <AppText variant="caption">
                      Outstanding liability is unavailable until card activity
                      can be loaded.
                    </AppText>
                  );
                })()}
                <DropdownField
                  label="Payment account"
                  options={sortedAssetAccounts}
                  selectedId={accountId}
                  onSelect={setAccountId}
                  disabled={loadingOptions}
                  emptyMessage={
                    loadingOptions
                      ? "Loading payment accounts…"
                      : "No asset accounts available."
                  }
                />
                <InlineFieldError message={fieldErrors.fundingAccount} />
              </>
            ) : (
              <>
                <DropdownField
                  label="Expense category"
                  options={sortedCategories}
                  selectedId={categoryId}
                  onSelect={setCategoryId}
                  disabled={loadingOptions}
                  emptyMessage={
                    loadingOptions
                      ? "Loading categories…"
                      : "No expense categories available."
                  }
                />
                <InlineFieldError message={fieldErrors.category} />
              </>
            )}
          </View>
        ) : null}
        {type === "transfer" ? (
          <View collapsable={false}>
            <View
              ref={(node) => setFieldAnchor("transferSource", node)}
              collapsable={false}
              style={{ marginBottom: theme.spacing.md }}
            >
              <DropdownField
                label="Source account"
                options={sortedTransferAccounts}
                selectedId={transfer.sourceAccountId}
                onSelect={(id) =>
                  setTransfer((t) => ({ ...t, sourceAccountId: id }))
                }
                disabled={loadingOptions}
                emptyMessage={
                  loadingOptions ? "Loading accounts…" : "No accounts available."
                }
              />
              <InlineFieldError message={fieldErrors.transferSource} />
            </View>
            <View
              ref={(node) => setFieldAnchor("transferDestination", node)}
              collapsable={false}
              style={{ marginBottom: theme.spacing.md }}
            >
              <DropdownField
                label="Destination account"
                options={sortedTransferAccounts}
                selectedId={transfer.destinationAccountId}
                onSelect={(id) =>
                  setTransfer((t) => ({ ...t, destinationAccountId: id }))
                }
                disabled={loadingOptions}
                emptyMessage={
                  loadingOptions ? "Loading accounts…" : "No accounts available."
                }
              />
              {transferSource &&
              transferDestination &&
              transferSource.id === transferDestination.id ? (
                <InlineFieldError
                  message="Source and destination accounts must be different."
                />
              ) : null}
              <InlineFieldError message={fieldErrors.transferDestination} />
            </View>
            {crossCurrency ? (
              <View
                ref={(node) => setFieldAnchor("transferRate", node)}
                collapsable={false}
              >
              <Field
                label={`Exchange rate (${transferSource?.currency} to ${transferDestination?.currency})`}
                value={transfer.transferRate}
                onChangeText={(v) =>
                  setTransfer((t) => ({ ...t, transferRate: v }))
                }
                keyboardType="decimal-pad"
                placeholder="e.g. 83 or 83/1"
                {...(fieldErrors.transferRate
                  ? { error: fieldErrors.transferRate }
                  : {})}
              />
              <InlineFieldError message={fieldErrors.transferRate} />
              </View>
            ) : null}
            {crossCurrency ? (
              <View
                ref={(node) => setFieldAnchor("destinationAmount", node)}
                collapsable={false}
              >
                <Field
                  label={`Destination amount (${transferDestination?.currency})`}
                  value={transfer.destinationAmount}
                  onChangeText={(value) =>
                    setTransfer((current) => ({
                      ...current,
                      destinationAmount: value,
                    }))
                  }
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  accessibilityHint="Enter exact destination minor units; do not include currency symbols."
                  {...(fieldErrors.destinationAmount
                    ? {
                        error: fieldErrors.destinationAmount,
                        accessibilityHint: fieldErrors.destinationAmount,
                      }
                    : {})}
                />
                <InlineFieldError message={fieldErrors.destinationAmount} />
              </View>
            ) : null}
            <View style={{ marginTop: theme.spacing.md }}>
              <View
                ref={(node) => setFieldAnchor("feeAmount", node)}
                collapsable={false}
              >
              <Field
                label={`Transfer fee (optional, ${transferSource?.currency ?? "source currency"})`}
                value={transfer.feeAmount}
                onChangeText={(value) =>
                  setTransfer((current) => ({
                    ...current,
                    feeAmount: value,
                  }))
                }
                keyboardType="decimal-pad"
                placeholder="0.00"
                {...(fieldErrors.feeAmount
                  ? {
                      error: fieldErrors.feeAmount,
                      accessibilityHint: fieldErrors.feeAmount,
                    }
                  : {})}
              />
              <InlineFieldError message={fieldErrors.feeAmount} />
              </View>
              {transfer.feeAmount.trim() ? (
                <View
                  ref={(node) => setFieldAnchor("feeCategory", node)}
                  collapsable={false}
                  style={{ marginTop: theme.spacing.md }}
                >
                  <DropdownField
                    label="Fee expense category"
                    options={sortedFeeCategories}
                    selectedId={transfer.feeExpenseCategoryId}
                    onSelect={(id) =>
                      setTransfer((current) => ({
                        ...current,
                        feeExpenseCategoryId: id,
                      }))
                    }
                    disabled={loadingOptions}
                    emptyMessage={
                      loadingOptions
                        ? "Loading categories…"
                        : "No expense categories available."
                    }
                  />
                  <InlineFieldError message={fieldErrors.feeCategory} />
                </View>
              ) : null}
              {transfer.feeAmount.trim() ? (
                <AppText variant="caption">
                  Fee is paid from the selected source account.
                </AppText>
              ) : null}
            </View>
          </View>
        ) : null}
        <Field
          label="Note (optional)"
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={3}
        />
        <AppText variant="heading" accessibilityRole="header">
          Receipts
        </AppText>
        <AppText variant="caption">
          Add receipts now, or after saving in transaction detail. Files stay on
          this device and may contain sensitive information.
        </AppText>
        {attachmentError ? (
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="assertive"
            style={{ color: theme.colors.danger }}
          >
            {attachmentError}
          </Text>
        ) : null}
        <Button
          label="Take receipt photo"
          accessibilityLabel="Take receipt photo"
          variant="secondary"
          busy={attachmentLoading}
          disabled={attachmentLoading || saving}
          onPress={() => void addFromCamera()}
        />
        <Button
          label="Choose receipt photo"
          accessibilityLabel="Choose receipt photo"
          variant="secondary"
          busy={attachmentLoading}
          disabled={attachmentLoading || saving}
          onPress={() => void addFromPhotoLibrary()}
        />
        <Button
          label="Choose receipt PDF or document"
          accessibilityLabel="Choose receipt PDF or document"
          variant="secondary"
          busy={attachmentLoading}
          disabled={attachmentLoading || saving}
          onPress={() => void addFromDocument()}
        />
        {pendingReceipts.length === 0 ? (
          <AppText variant="caption">No receipts selected.</AppText>
        ) : (
          pendingReceipts.map((receipt) => (
            <View key={receipt.id}>
              <AppText>{receipt.fileName}</AppText>
              <Button
                label="Remove selected receipt"
                accessibilityLabel={`Remove selected receipt ${receipt.fileName}`}
                variant="secondary"
                disabled={saving}
                onPress={() =>
                  setPendingReceipts((current) =>
                    current.filter((item) => item.id !== receipt.id),
                  )
                }
              />
            </View>
          ))
        )}
        {generalError ? (
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="assertive"
            style={{ color: theme.colors.danger }}
          >
            {generalError}
          </Text>
        ) : null}
        {!loadingOptions &&
        (type === "card-purchase" || type === "card-repayment") &&
        sortedCardAccounts.length === 0 ? (
          <AppText variant="caption">
            Card entry is unavailable because no credit-card liability account
            is available. Create a credit-card account before retrying.
          </AppText>
        ) : null}
        {!loadingOptions &&
        type === "card-repayment" &&
        sortedAssetAccounts.length === 0 ? (
          <AppText variant="caption">
            Repayment is unavailable because no asset account can fund the
            payment.
          </AppText>
        ) : null}
        <Button
          label={
            type === "transfer"
              ? "Preview transfer"
              : type === "card-purchase"
                ? "Review card purchase"
                : type === "card-repayment"
                  ? "Review card repayment"
                  : "Save transaction offline"
          }
          busy={saving || loadingOptions}
          disabled={
            loadingOptions ||
            accounts.length === 0 ||
            ((type === "card-purchase" || type === "card-repayment") &&
              (sortedCardAccounts.length === 0 ||
                (type === "card-repayment" && sortedAssetAccounts.length === 0)))
          }
          onPress={() => {
            if (type !== "transfer") {
              void submit();
              return;
            }
            const validation = validateTransferForm({
              amount,
              merchant,
              date,
              sourceAccountId: transfer.sourceAccountId,
              destinationAccountId: transfer.destinationAccountId,
              transferRate: transfer.transferRate,
              destinationAmount: transfer.destinationAmount,
              feeAmount: transfer.feeAmount,
              feeExpenseCategoryId: transfer.feeExpenseCategoryId,
              accounts,
              expenseCategories,
            });
            setFieldErrors(validation.errors);
            if (firstInvalidEntryField(validation.errors)) {
              Keyboard.dismiss();
              return;
            }
            setPreviewTransfer(true);
          }}
        />
        <Button
          label="Cancel"
          variant="secondary"
          onPress={() => {
            if (amount || merchant || note || pendingReceipts.length > 0) {
              Alert.alert(
                "Discard entry?",
                "Your unsaved transaction will be lost.",
                [
                  { text: "Keep editing", style: "cancel" },
                  {
                    text: "Discard",
                    style: "destructive",
                    onPress: () => navigation.goBack(),
                  },
                ],
              );
            } else navigation.goBack();
          }}
        />
        {previewTransfer ? (
          <Modal
            animationType="slide"
            presentationStyle="pageSheet"
            visible
            onRequestClose={() => setPreviewTransfer(false)}
          >
            <View
              style={{
                flex: 1,
                justifyContent: "center",
                backgroundColor: theme.colors.background,
                padding: theme.spacing.lg,
              }}
            >
              <AppText variant="title" accessibilityRole="header">
                Confirm transfer
              </AppText>
              <CardPreview label="From" value={transferSource?.name ?? "Source account"} />
              <CardPreview label="To" value={transferDestination?.name ?? "Destination account"} />
              <CardPreview label="Source amount" value={`${amount} ${transferSource?.currency ?? ""}`} />
              {crossCurrency ? (
                <>
                  <CardPreview
                    label="Destination amount"
                    value={`${transfer.destinationAmount} ${transferDestination?.currency ?? ""}`}
                  />
                  <CardPreview label="Exchange rate" value={transfer.transferRate} />
                </>
              ) : null}
              {transfer.feeAmount.trim() ? (
                <CardPreview
                  label="Transfer fee"
                  value={`${transfer.feeAmount} ${transferSource?.currency ?? ""}`}
                />
              ) : null}
              <AppText variant="caption">
                Posting creates the transfer and fee as one atomic local transaction.
              </AppText>
              {generalError ? (
                <Text accessibilityRole="alert" style={{ color: theme.colors.danger }}>
                  {generalError}
                </Text>
              ) : null}
              <Row>
                <Button
                  label="Edit"
                  variant="secondary"
                  onPress={() => setPreviewTransfer(false)}
                />
                <Button
                  label="Post transfer"
                  busy={saving}
                  onPress={() => void submit()}
                />
              </Row>
            </View>
          </Modal>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function ViewDateControl({
  date,
  onOpen,
  expanded,
  error,
}: {
  date: string;
  onOpen: () => void;
  expanded: boolean;
  error: string | undefined;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Financial date: ${date}. Choose date${
        error ? `. Error: ${error}` : ""
      }`}
      accessibilityHint={error}
      accessibilityState={{ expanded }}
      onPress={onOpen}
      style={{
        minHeight: 56,
        flexDirection: "row",
        alignItems: "center",
        gap: theme.spacing.md,
        paddingHorizontal: theme.spacing.md,
        marginBottom: theme.spacing.md,
        borderWidth: 1,
        borderColor: error ? theme.colors.danger : theme.colors.border,
        borderRadius: theme.radius.md,
        backgroundColor: theme.colors.surface,
      }}
    >
      <View
        accessible={false}
        style={{
          width: 36,
          height: 36,
          borderRadius: theme.radius.sm,
          backgroundColor: theme.colors.surfaceStrong,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <MaterialCommunityIcons
          name="calendar-month-outline"
          size={20}
          color={theme.colors.primary}
        />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="caption" color={theme.colors.muted}>
          Financial date
        </AppText>
        <AppText>{date}</AppText>
      </View>
    </Pressable>
  );
}

function InlineFieldError({
  message,
}: {
  message: string | undefined;
}): React.JSX.Element | null {
  const { theme } = useTheme();
  if (!message) return null;
  return (
    <Text
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={{ color: theme.colors.danger, marginBottom: theme.spacing.md }}
    >
      {message}
    </Text>
  );
}

function CardPreview({
  label,
  value,
}: {
  label: string;
  value: string;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <Row
      style={{
        minHeight: 48,
        marginTop: theme.spacing.sm,
        paddingHorizontal: theme.spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
      }}
    >
      <AppText variant="caption">{label}</AppText>
      <AppText>{value}</AppText>
    </Row>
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
  return (
    <Button
      label={label}
      variant={selected ? "primary" : "secondary"}
      onPress={onPress}
    />
  );
}
