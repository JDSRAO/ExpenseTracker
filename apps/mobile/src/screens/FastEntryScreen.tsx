import {
  AppText,
  Button,
  DropdownField,
  Field,
  Row,
  Screen,
  getMotionDuration,
  MOTION_EASING,
  useReduceMotion,
  useTheme,
} from "@expense/ui";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as Crypto from "expo-crypto";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import {
  AccessibilityInfo,
  Alert,
  Animated,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  findNodeHandle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { isReceiptAttachmentSizeAllowed, isSupportedReceiptAttachmentMimeType } from "@expense/import-export";
import { currencyScale } from "@expense/validation";
import type { DateFormat } from "@expense/domain";
import { classifyRecoveryError, type RecoveryInfo } from "@expense/database";
import type { EntryOption, FastEntryStage } from "../data/types";
import type { AllocationFormRow } from "./entryFormValidation";
import { formatMoney, formatMoneyInput, parseExactMoney } from "../data/money";
import { displayCalendarDate } from "../data/displayFormat";
import { ExpoReceiptAttachmentStore } from "../data/receiptAttachmentStore";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";
import {
  dateAfterPickerChange,
  dateForFinancialDate,
  entryOptionPathById,
  formatLocalFinancialDate,
  sortEntryOptionsAlphabetically,
  validCategoryId,
} from "./entryForm";
import {
  classifyEntryRepositoryError,
  firstInvalidEntryField,
  canTransitionFastEntryStage,
  validateFastEntryDetails,
  validateEntryForm,
  validateCardEntryForm,
  validateTransferForm,
  type EntryField,
  type EntryFieldErrors,
  validateSplitAllocations,
  getFastEntryTypeSwitchState,
  type FastEntryTransactionType,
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
  const insets = useSafeAreaInsets();
  const { repository, workspaceId, refresh, workspace } = useFinance();
  const [type, setType] = useState<FastEntryTransactionType>("expense");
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
  const [postingSuccess, setPostingSuccess] = useState(false);
  const [postingSuccessDetails, setPostingSuccessDetails] = useState<{
    amountLabel: string;
    destinationLabel: string;
  } | null>(null);
  const submissionInFlightRef = useRef(false);
  const successNavigationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pendingReceipts, setPendingReceipts] = useState<readonly PendingReceipt[]>([]);
  const [attachmentLoading, setAttachmentLoading] = useState(false);
  const [attachmentError, setAttachmentError] = useState("");
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [entryOptionsRecovery, setEntryOptionsRecovery] = useState<RecoveryInfo | null>(null);
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const fieldAnchors = useRef<
    Partial<Record<EntryField, React.ElementRef<typeof View>>>
  >({});
  // Bumped on each failed submit; the effect below focuses the first invalid field.
  const [focusRequest, setFocusRequest] = useState<{
    id: number;
    field: EntryField;
    message: string;
    // First allocation row, used when the allocations error is the first invalid field.
    allocationKey?: string | undefined;
  } | null>(null);
  const focusRequestIdRef = useRef(0);
  // Refs for TextInput-backed fields that can be the first invalid field.
  type FieldInput = React.ElementRef<typeof Field>;
  const amountInputRef = useRef<FieldInput>(null);
  const merchantInputRef = useRef<FieldInput>(null);
  const transferRateInputRef = useRef<FieldInput>(null);
  const destinationAmountInputRef = useRef<FieldInput>(null);
  const feeAmountInputRef = useRef<FieldInput>(null);
  const allocationAmountInputRefs = useRef<Record<string, FieldInput | null>>({});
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
    transferRate: "",
    destinationAmount: "",
    feeAmount: "",
    feeExpenseCategoryId: "",
  });
  const repeatDraft = route.params?.repeatDraft;
  const repeatAppliedRef = useRef(false);
  const [entryStage, setEntryStage] = useState<FastEntryStage>("details");
  const [moreDetailsOpen, setMoreDetailsOpen] = useState(false);
  const [typeSwitchNotice, setTypeSwitchNotice] = useState("");
  const reduceMotion = useReduceMotion();
  const stageOpacity = useRef(new Animated.Value(1)).current;
  const stageTranslateX = useRef(new Animated.Value(0)).current;
  const moreDetailsOpacity = useRef(new Animated.Value(0)).current;
  const moreDetailsTranslateY = useRef(new Animated.Value(8)).current;

  useEffect(() => {
    if (route.params?.initialType !== "expense") return;
    setType("expense");
    typeRef.current = "expense";
    setAmount("");
    setMerchant("");
    setDate(formatLocalFinancialDate(new Date()));
    setCategoryId("");
    setSplitEnabled(false);
    setAllocations([]);
    allocationKeyRef.current = 0;
    setAccountId("");
    setCardAccountId("");
    setPaymentModeId("");
    setNote("");
    setGeneralError("");
    setFieldErrors({});
    setPostingSuccess(false);
    setPostingSuccessDetails(null);
    setEntryStage("details");
    setMoreDetailsOpen(false);
    setTypeSwitchNotice("");
    setPendingReceipts([]);
    setAttachmentError("");
    setTransfer({
      sourceAccountId: "",
      destinationAccountId: "",
      transferRate: "",
      destinationAmount: "",
      feeAmount: "",
      feeExpenseCategoryId: "",
    });
  }, [route.params?.initialType]);

  const transitionEntryStage = useCallback(
    (
      targetStage: FastEntryStage,
      guards: { captureValid: boolean; detailsValid: boolean },
    ): boolean => {
      if (
        !canTransitionFastEntryStage(entryStage, targetStage, guards)
      ) {
        return false;
      }
      setEntryStage(targetStage);
      return true;
    },
    [entryStage],
  );

  useEffect(() => {
    if (reduceMotion) {
      stageOpacity.setValue(1);
      stageTranslateX.setValue(0);
      return;
    }
    stageOpacity.setValue(0.72);
    stageTranslateX.setValue(entryStage === "review" ? 12 : -12);
    Animated.parallel([
      Animated.timing(stageOpacity, {
        toValue: 1,
        duration: getMotionDuration("state", false),
        easing: MOTION_EASING.decelerate,
        useNativeDriver: true,
      }),
      Animated.timing(stageTranslateX, {
        toValue: 0,
        duration: getMotionDuration("state", false),
        easing: MOTION_EASING.decelerate,
        useNativeDriver: true,
      }),
    ]).start();
  }, [entryStage, reduceMotion, stageOpacity, stageTranslateX]);

  useEffect(() => {
    if (reduceMotion) {
      moreDetailsOpacity.setValue(moreDetailsOpen ? 1 : 0);
      moreDetailsTranslateY.setValue(0);
      return;
    }
    Animated.parallel([
      Animated.timing(moreDetailsOpacity, {
        toValue: moreDetailsOpen ? 1 : 0,
        duration: getMotionDuration("reveal", false),
        easing: MOTION_EASING.decelerate,
        useNativeDriver: true,
      }),
      Animated.timing(moreDetailsTranslateY, {
        toValue: moreDetailsOpen ? 0 : 8,
        duration: getMotionDuration("reveal", false),
        easing: MOTION_EASING.decelerate,
        useNativeDriver: true,
      }),
    ]).start();
  }, [moreDetailsOpen, reduceMotion, moreDetailsOpacity, moreDetailsTranslateY]);

  useEffect(() => () => {
    if (successNavigationTimerRef.current !== null) {
      clearTimeout(successNavigationTimerRef.current);
    }
  }, []);

  const completePosting = useCallback((
    transactionId: string,
    receiptAttachmentError: string | null | undefined,
    successDetails: { amountLabel: string; destinationLabel: string },
  ): void => {
    refresh();
    setSaving(false);
    setPostingSuccessDetails(successDetails);
    setPostingSuccess(true);
    AccessibilityInfo.announceForAccessibility("Transaction saved");
    const delay = getMotionDuration("state", reduceMotion);
    if (successNavigationTimerRef.current !== null) {
      clearTimeout(successNavigationTimerRef.current);
    }
    successNavigationTimerRef.current = setTimeout(() => {
      navigation.replace("TransactionDetail", {
        transactionId,
        ...(receiptAttachmentError ? { receiptAttachmentError } : {}),
      });
    }, delay);
  }, [navigation, reduceMotion, refresh]);

  const firstInvalidField = firstInvalidEntryField(fieldErrors);
  useEffect(() => {
    if (firstInvalidField === "merchant" || firstInvalidField === "allocations") {
      setMoreDetailsOpen(true);
    }
  }, [firstInvalidField]);

  // Runs only after a failed submit. It must not run on per-field error clearing,
  // so typing never moves focus or scroll.
  useEffect(() => {
    if (!focusRequest) return;
    const frame = requestAnimationFrame(() => {
      // Merchant and allocations may mount only after More details opens.
      const anchor = fieldAnchors.current[focusRequest.field];
      const scrollView = scrollRef.current;
      if (anchor && scrollView) {
        anchor.measureLayout(
          scrollView,
          (_x, y) => scrollView.scrollTo({ y: Math.max(0, y - 16), animated: true }),
          () => undefined,
        );
      }
      // Text inputs get real keyboard focus; other controls get accessibility focus.
      let input: FieldInput | null = null;
      switch (focusRequest.field) {
        case "amount":
          input = amountInputRef.current;
          break;
        case "merchant":
          input = merchantInputRef.current;
          break;
        case "transferRate":
          input = transferRateInputRef.current;
          break;
        case "destinationAmount":
          input = destinationAmountInputRef.current;
          break;
        case "feeAmount":
          input = feeAmountInputRef.current;
          break;
        case "allocations":
          input = focusRequest.allocationKey
            ? (allocationAmountInputRefs.current[focusRequest.allocationKey] ?? null)
            : null;
          break;
        default:
          input = null;
      }
      if (input) {
        input.focus();
      } else {
        const handle = anchor ? findNodeHandle(anchor) : null;
        if (handle != null) AccessibilityInfo.setAccessibilityFocus(handle);
      }
      AccessibilityInfo.announceForAccessibility(focusRequest.message);
    });
    return () => cancelAnimationFrame(frame);
  }, [focusRequest]);

  const showFieldErrors = (errors: EntryFieldErrors): void => {
    setFieldErrors(errors);
    const field = firstInvalidEntryField(errors);
    const message = field ? errors[field] : undefined;
    if (!field || !message) return;
    focusRequestIdRef.current += 1;
    setFocusRequest({
      id: focusRequestIdRef.current,
      field,
      message,
      allocationKey: allocations[0]?.key,
    });
  };


  // Clears one field's error when that field is edited; other errors stay until the next submit.
  const clearFieldError = useCallback((field: EntryField): void => {
    setFieldErrors((current) => {
      if (current[field] === undefined) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }, []);

  const loadOptions = useCallback(async () => {
    const reminderEntry = route.params?.initialType === "expense";
    setLoadingOptions(true);
    setEntryOptionsRecovery(null);
    setGeneralError("");
    try {
      const options = await repository.entryOptions(workspaceId);
      setEntryOptionsRecovery(null);
      setGeneralError("");
      setAccounts(options.accounts);
      setIncomeCategories(options.incomeCategories);
      setExpenseCategories(options.expenseCategories);
      // Entry options are fetched from the active-mode repository contract.
      const activeModes = options.paymentModes.filter(
        (mode) => mode.active !== false,
      );
      setPaymentModes(activeModes);
      setActivePaymentModes(activeModes);
      setAccountId((current) =>
        options.accounts.some(
          (account) =>
            account.id === current &&
            account.classification === "ASSET" &&
            account.active !== false,
        )
          ? current
          : "",
      );
      setCardAccountId((current) =>
        options.accounts.some(
          (account) =>
            account.id === current &&
            account.accountType === "CREDIT_CARD" &&
            account.classification === "LIABILITY",
        )
          ? current
          : "",
      );
      setTransfer((current) => ({
        ...current,
        sourceAccountId: options.accounts.some(
          (account) =>
            account.id === current.sourceAccountId &&
            account.classification === "ASSET" &&
            account.active !== false,
        )
          ? current.sourceAccountId
          : "",
        destinationAccountId: options.accounts.some(
          (account) =>
            account.id === current.destinationAccountId &&
            account.classification === "ASSET" &&
            account.active !== false,
        )
          ? current.destinationAccountId
          : "",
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
        !reminderEntry && activeModes.some((mode) => mode.id === current)
          ? current
          : !reminderEntry
            ? activeModes[0]?.id ?? ""
            : "",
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
            : "",
        );

        const repeatPaymentAvailable =
          repeatDraft.paymentMode.status === "available" &&
          activeModes.some((mode) => mode.id === repeatDraft.paymentMode.id);
        setPaymentModeId(
          repeatPaymentAvailable
            ? repeatDraft.paymentMode.id
            : "",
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
                : "",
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
      const recovery = classifyRecoveryError(cause);
      setEntryOptionsRecovery(recovery);
      setAccounts([]);
      setIncomeCategories([]);
      setExpenseCategories([]);
      setPaymentModes([]);
      setActivePaymentModes([]);
      setAccountId("");
      setCardAccountId("");
      setPaymentModeId("");
      setGeneralError("");
    } finally {
      setLoadingOptions(false);
    }
  }, [repository, repeatDraft, route.params?.initialType, workspaceId]);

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
  // Category lists arrive from the data layer already ordered for grouping
  // (standalone leaves, then child leaves under their parent heading).
  // Re-sorting by name would scatter child leaves away from their heading.
  const sortedCategories = activeCategories;
  const sortedFeeCategories = expenseCategories;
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

  const validateDetailsForReview = (): boolean => {
    const selectedCard = accounts.find(
      (account) => account.id === cardAccountId,
    );
    const validation = validateFastEntryDetails({
      type,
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
      allocations,
      cardAccountId,
      ...(type === "card-repayment" && selectedCard?.outstandingMinor !== undefined
        ? { outstandingMinor: selectedCard.outstandingMinor }
        : {}),
      transferSourceAccountId: transfer.sourceAccountId,
      transferDestinationAccountId: transfer.destinationAccountId,
      transferRate: transfer.transferRate,
      destinationAmount: transfer.destinationAmount,
      feeAmount: transfer.feeAmount,
      feeExpenseCategoryId: transfer.feeExpenseCategoryId,
      expenseCategories,
    });
    showFieldErrors(validation.errors);
    const firstInvalid = firstInvalidEntryField(validation.errors);
    if (firstInvalid) {
      if (firstInvalid === "merchant" || firstInvalid === "allocations") {
        setMoreDetailsOpen(true);
      }
      Keyboard.dismiss();
      return false;
    }
    return validation.amountMinor !== undefined;
  };

  const submit = async (): Promise<void> => {
    setGeneralError("");
    const selectedCard = accounts.find(
      (account) => account.id === cardAccountId,
    );
    const detailsValidation = validateFastEntryDetails({
      type,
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
      allocations,
      cardAccountId,
      ...(type === "card-repayment" && selectedCard?.outstandingMinor !== undefined
        ? { outstandingMinor: selectedCard.outstandingMinor }
        : {}),
      transferSourceAccountId: transfer.sourceAccountId,
      transferDestinationAccountId: transfer.destinationAccountId,
      transferRate: transfer.transferRate,
      destinationAmount: transfer.destinationAmount,
      feeAmount: transfer.feeAmount,
      feeExpenseCategoryId: transfer.feeExpenseCategoryId,
      expenseCategories,
    });
    showFieldErrors(detailsValidation.errors);
    const firstInvalid = firstInvalidEntryField(detailsValidation.errors);
    if (firstInvalid) {
      if (firstInvalid === "merchant" || firstInvalid === "allocations") {
        setMoreDetailsOpen(true);
      }
      setEntryStage("details");
      Keyboard.dismiss();
      return;
    }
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
      showFieldErrors(validation.errors);
      if (firstInvalidEntryField(validation.errors)) {
        Keyboard.dismiss();
        return;
      }
      if (validation.amountMinor === undefined) return;
      const postedAmountMinor = validation.amountMinor;
      if (submissionInFlightRef.current) return;
      submissionInFlightRef.current = true;
      setSaving(true);
      void repository
        .addTransaction({
          workspaceId,
          type,
          amountMinor: validation.amountMinor,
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
                    amountMinor: validation.amountMinor,
                  },
                ],
              }
            : {}),
        })
        .then(async (transaction) => {
          const receiptAttachmentError = await attachPendingReceipts(transaction.id);
          completePosting(transaction.id, receiptAttachmentError, {
            amountLabel: formatMoney(
              postedAmountMinor,
              workspace.currency,
              currencyScale(workspace.currency),
              workspace.numberFormat,
            ),
            destinationLabel: accounts.find((item) => item.id === (direction === "purchase" ? cardAccountId : accountId))?.name
              ?? (direction === "purchase" ? "Card account" : "Payment account"),
          });
        })
        .catch((cause: unknown) => {
          const failure = classifyEntryRepositoryError(cause);
          if (failure.kind === "field") {
            showFieldErrors(failure.errors);
            setGeneralError("");
            Keyboard.dismiss();
          } else {
            setFieldErrors({});
            setGeneralError(failure.message);
          }
        })
        .finally(() => {
          submissionInFlightRef.current = false;
          setSaving(false);
        });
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
      showFieldErrors(validation.errors);
      if (firstInvalidEntryField(validation.errors)) {
        Keyboard.dismiss();
        return;
      }
      if (
        validation.amountMinor === undefined ||
        validation.destinationAmountMinor === undefined
      )
        return;
      if (submissionInFlightRef.current) return;
      submissionInFlightRef.current = true;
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
        const receiptAttachmentError = await attachPendingReceipts(transaction.id);
        completePosting(transaction.id, receiptAttachmentError, {
          amountLabel: formatMoney(
            validation.amountMinor,
            transferSource!.currency!,
            transferSource!.scale!,
            workspace.numberFormat,
          ),
          destinationLabel: transferDestination?.name ?? "Destination account",
        });
      } catch (cause) {
        const failure = classifyEntryRepositoryError(cause);
        if (failure.kind === "field") {
          showFieldErrors(failure.errors);
          setGeneralError("");
          Keyboard.dismiss();
        } else {
          setFieldErrors({});
          setGeneralError(failure.message);
        }
      } finally {
        submissionInFlightRef.current = false;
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
    showFieldErrors(validation.errors);
    if (firstInvalidEntryField(validation.errors)) {
      Keyboard.dismiss();
      return;
    }
    if (validation.amountMinor === undefined) return;
    if (submissionInFlightRef.current) return;
    submissionInFlightRef.current = true;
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
      completePosting(transaction.id, receiptAttachmentError, {
        amountLabel: formatMoney(
          validation.amountMinor,
          workspace.currency,
          currencyScale(workspace.currency),
          workspace.numberFormat,
        ),
        destinationLabel: accounts.find((item) => item.id === accountId)?.name ?? "Account",
      });
    } catch (cause) {
      const failure = classifyEntryRepositoryError(cause);
      if (failure.kind === "field") {
        showFieldErrors(failure.errors);
        setGeneralError("");
        Keyboard.dismiss();
      } else {
        setFieldErrors({});
        setGeneralError(failure.message);
      }
    } finally {
      submissionInFlightRef.current = false;
      setSaving(false);
    }
  };

  const changeType = (
    nextType: FastEntryTransactionType,
  ): void => {
    if (entryStage === "review") {
      transitionEntryStage("details", {
        captureValid: true,
        detailsValid: true,
      });
    }
    const switched = getFastEntryTypeSwitchState(
      typeRef.current,
      nextType,
      {
        categoryId,
        splitEnabled,
        allocations,
        accountId,
        cardAccountId,
        paymentModeId,
        transferSourceAccountId: transfer.sourceAccountId,
        transferDestinationAccountId: transfer.destinationAccountId,
        transferRate: transfer.transferRate,
        destinationAmount: transfer.destinationAmount,
        feeAmount: transfer.feeAmount,
        feeExpenseCategoryId: transfer.feeExpenseCategoryId,
      },
      {
        incomeCategoryIds: incomeCategories
          .filter((category) => category.active !== false)
          .map((category) => category.id),
        expenseCategoryIds: expenseCategories
          .filter((category) => category.active !== false)
          .map((category) => category.id),
      },
    );
    typeRef.current = switched.type;
    setType(switched.type);
    const typeLabel =
      switched.type === "card-purchase"
        ? "Card purchase"
        : switched.type === "card-repayment"
          ? "Card repayment"
          : switched.type.charAt(0).toUpperCase() + switched.type.slice(1);
    setTypeSwitchNotice(
      switched.cleared.length === 0
        ? `Selected ${typeLabel}.`
        : `Selected ${typeLabel}. Cleared incompatible ${switched.cleared.join(", ")} selections.`,
    );
    setCategoryId(switched.categoryId);
    setSplitEnabled(switched.splitEnabled);
    setAllocations(switched.allocations);
    setAccountId(switched.accountId);
    setCardAccountId(switched.cardAccountId);
    setPaymentModeId(switched.paymentModeId);
    setTransfer({
      sourceAccountId: switched.transferSourceAccountId,
      destinationAccountId: switched.transferDestinationAccountId,
      transferRate: switched.transferRate,
      destinationAmount: switched.destinationAmount,
      feeAmount: switched.feeAmount,
      feeExpenseCategoryId: switched.feeExpenseCategoryId,
    });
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
    clearFieldError("date");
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
        keyboardDismissMode="interactive"
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: Math.max(theme.spacing.xl, insets.bottom + theme.spacing.lg),
        }}
      >
        <AppText variant="title" accessibilityRole="header">
          Fast transaction entry
        </AppText>
        <View
          accessibilityLabel={`Entry stage: ${entryStage}`}
          accessibilityLiveRegion="polite"
          style={{
            alignSelf: "flex-start",
            borderRadius: theme.radius.pill,
            borderWidth: entryStage === "review" ? 1 : 0,
            borderColor: theme.colors.highlight,
            backgroundColor: entryStage === "review" ? theme.colors.highlightSurface : undefined,
            paddingHorizontal: entryStage === "review" ? theme.spacing.md : 0,
            paddingVertical: entryStage === "review" ? theme.spacing.xs : 0,
          }}
        >
          <AppText
            variant="caption"
            {...(entryStage === "review" ? { color: theme.colors.highlight } : {})}
          >
            Stage: {entryStage}
          </AppText>
        </View>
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
                {`A previous selection is unavailable. Replace the unavailable ${[
                  repeatDraft.account.status !== "available" ? "account" : null,
                  repeatDraft.category.status !== "available" ? "category" : null,
                  repeatDraft.paymentMode.status !== "available" ? "payment mode" : null,
                  ...repeatDraft.allocations
                    .filter((allocation) => allocation.categoryStatus !== "available")
                    .map(() => "split category"),
                ].filter((value, index, values): value is string => value !== null && values.indexOf(value) === index).join(", ")} before saving. Choose a standalone or child category; parent categories cannot receive transactions.`}
              </AppText>
            ) : null}
          </View>
        ) : null}
        {typeSwitchNotice ? (
          <View accessibilityRole="alert" accessibilityLiveRegion="polite">
            <AppText color={theme.colors.muted}>{typeSwitchNotice}</AppText>
          </View>
        ) : null}
        {entryOptionsRecovery ? (
          <View
            accessibilityRole="alert"
            style={{
              borderWidth: 1,
              borderColor: theme.colors.border,
              borderRadius: theme.radius.md,
              padding: theme.spacing.md,
              gap: theme.spacing.sm,
            }}
          >
            <AppText variant="heading" accessibilityRole="header">
              {entryOptionsRecovery.title}
            </AppText>
            <AppText variant="caption">
              {entryOptionsRecovery.description} Retrying reloads entry choices. Your unsaved entered values are kept.
            </AppText>
            {entryOptionsRecovery.retryability === "non_retryable" ? (
              <AppText variant="caption" color={theme.colors.muted}>
                Restore a compatible backup
              </AppText>
            ) : (
              <Button
                label="Try again"
                onPress={() => void loadOptions()}
              />
            )}
          </View>
        ) : null}
        {entryStage !== "review" ? (
          <>
            <View style={{ marginBottom: theme.spacing.md }}>
              <DropdownField
                label="Transaction type"
                options={[
                  { id: "expense", name: "Expense" },
                  { id: "income", name: "Income" },
                  { id: "transfer", name: "Transfer" },
                  { id: "card-purchase", name: "Card purchase" },
                  { id: "card-repayment", name: "Card repayment" },
                ]}
                selectedId={type}
                onSelect={(selectedId) =>
                  changeType(selectedId as FastEntryTransactionType)
                }
                disabled={loadingOptions}
                emptyMessage="Entry choices are loading."
              />
            </View>
          </>
        ) : null}
        <View
          ref={(node) => setFieldAnchor("amount", node)}
          collapsable={false}
        >
          <Field
            ref={amountInputRef}
            label={`Amount (${workspace.currency})`}
            value={amount}
            onChangeText={(value) => {
              setAmount(value);
              clearFieldError("amount");
            }}
            keyboardType="decimal-pad"
            placeholder="0.00"
            editable={!saving && !postingSuccess}
            autoFocus={entryStage === "details"}
            accessibilityHint="Enter a positive amount in the workspace currency."
            {...(fieldErrors.amount
              ? {
                  error: fieldErrors.amount,
                  accessibilityHint: `${fieldErrors.amount} Enter a positive amount in the workspace currency.`,
                }
              : {})}
          />
        </View>
        {entryStage !== "review" ? (
          <>
            <View
              ref={(node) => setFieldAnchor("merchant", node)}
              collapsable={false}
            >
              <Field
                ref={merchantInputRef}
                label="Description or merchant"
                value={merchant}
                onChangeText={(value) => {
                  setMerchant(value);
                  clearFieldError("merchant");
                }}
                autoCapitalize="sentences"
                {...(fieldErrors.merchant
                  ? {
                      error: fieldErrors.merchant,
                      accessibilityHint: fieldErrors.merchant,
                    }
                  : {})}
              />
            </View>
          </>
        ) : null}
        {entryStage === "details" ? (
          <Animated.View
            style={{
              opacity: stageOpacity,
              transform: [{ translateX: stageTranslateX }],
            }}
          >
        <AppText variant="caption">
          Complete the required fields for this transaction type.
        </AppText>
        <AppText variant="heading" accessibilityRole="header">
          Required transaction details
        </AppText>
        <View
          ref={(node) => setFieldAnchor("date", node)}
          collapsable={false}
        >
          <ViewDateControl
            date={date}
            dateFormat={workspace.dateFormat}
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
                paddingHorizontal: theme.spacing.lg,
                paddingTop: Math.max(theme.spacing.lg, insets.top),
                paddingBottom: Math.max(theme.spacing.lg, insets.bottom),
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
                    clearFieldError("date");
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
            {!splitEnabled ? (
              <View
                ref={(node) => setFieldAnchor("category", node)}
                collapsable={false}
              >
                <DropdownField
                  label="Category"
                  options={sortedCategories}
                  selectedId={categoryId}
                  onSelect={(id) => {
                    setCategoryId(id);
                    clearFieldError("category");
                  }}
                  disabled={loadingOptions}
                  emptyMessage={
                    loadingOptions
                      ? "Loading categories…"
                      : "No categories available."
                  }
                />
                <InlineFieldError message={fieldErrors.category} />
              </View>
            ) : (
              <AppText variant="caption">
                Split allocation is active. Manage allocations in More details.
              </AppText>
            )}
            <View
              ref={(node) => setFieldAnchor("account", node)}
              collapsable={false}
            >
              <DropdownField
                label="Account"
                options={sortedAccounts}
                selectedId={accountId}
                onSelect={(id) => {
                  setAccountId(id);
                  clearFieldError("account");
                }}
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
                onSelect={(id) => {
                  setPaymentModeId(id);
                  clearFieldError("paymentMode");
                }}
                disabled={loadingOptions}
                emptyMessage={
                  loadingOptions
                    ? "Loading payment modes…"
                    : activePaymentModes.length === 0
                      ? "No payment modes available."
                      : "No active payment modes available."
                }
              />
              <InlineFieldError message={fieldErrors.paymentMode} />
            </View>
          </>
        ) : null}
        <Button
          label={moreDetailsOpen ? "Hide more details" : "More details"}
          accessibilityLabel={moreDetailsOpen ? "Hide more details" : "More details"}
          variant="secondary"
          onPress={() => setMoreDetailsOpen((open) => !open)}
        />
        {moreDetailsOpen && type !== "transfer" &&
        type !== "card-purchase" &&
        type !== "card-repayment" ? (
          <Animated.View
            style={{
              opacity: moreDetailsOpacity,
              transform: [{ translateY: moreDetailsTranslateY }],
            }}
          >
        <View
          ref={(node) =>
            setFieldAnchor(splitEnabled ? "allocations" : "category", node)
          }
          collapsable={false}
        >
          <AppText variant="caption">
            Optional split
          </AppText>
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
              Split entry is unavailable because no {type} categories are available. Add or activate a {type} category before retrying.
            </AppText>
          ) : null}
          {splitEnabled ? (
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
                    ref={(node) => {
                      allocationAmountInputRefs.current[allocation.key] = node;
                    }}
                    label={`Allocation ${index + 1} amount (${workspace.currency})`}
                    value={allocation.amount}
                    onChangeText={(value) => {
                      setAllocations((current) =>
                        current.map((row) =>
                          row.key === allocation.key
                            ? { ...row, amount: value }
                            : row,
                        ),
                      );
                      clearFieldError("allocations");
                    }}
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
                          workspace.numberFormat,
                        )}`
                      : `Over allocated: ${formatMoney(
                          splitPreview.remainingMinor,
                          workspace.currency,
                          currencyScale(workspace.currency),
                          workspace.numberFormat,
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
          ) : null}
        </View>
          </Animated.View>
        ) : null}
        {type === "card-purchase" || type === "card-repayment" ? (
          <View style={{ gap: theme.spacing.sm }}>
            <AppText variant="heading" accessibilityRole="header">
              Card details
            </AppText>
            <View
              ref={(node) => setFieldAnchor("cardAccount", node)}
              collapsable={false}
            >
              <DropdownField
                label="Credit card liability"
                options={sortedCardAccounts}
                selectedId={cardAccountId}
                onSelect={(id) => {
                  setCardAccountId(id);
                  clearFieldError("cardAccount");
                }}
                disabled={loadingOptions}
                emptyMessage={
                  loadingOptions
                    ? "Loading credit cards…"
                    : "No credit-card liability accounts available. Add or activate a credit-card account before retrying."
                }
              />
              <InlineFieldError message={fieldErrors.cardAccount} />
            </View>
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
                <View
                  ref={(node) => setFieldAnchor("fundingAccount", node)}
                  collapsable={false}
                >
                  <DropdownField
                    label="Payment account"
                    options={sortedAssetAccounts}
                    selectedId={accountId}
                    onSelect={(id) => {
                      setAccountId(id);
                      clearFieldError("fundingAccount");
                    }}
                    disabled={loadingOptions}
                    emptyMessage={
                      loadingOptions
                        ? "Loading payment accounts…"
                        : "No asset accounts available. Add or activate an asset account before retrying."
                    }
                  />
                  <InlineFieldError message={fieldErrors.fundingAccount} />
                </View>
              </>
            ) : (
              <>
                <View
                  ref={(node) => setFieldAnchor("category", node)}
                  collapsable={false}
                >
                  <DropdownField
                    label="Expense category"
                    options={sortedCategories}
                    selectedId={categoryId}
                    onSelect={(id) => {
                      setCategoryId(id);
                      clearFieldError("category");
                    }}
                    disabled={loadingOptions}
                    emptyMessage={
                      loadingOptions
                        ? "Loading categories…"
                        : "No expense categories available. Add or activate an expense category before retrying."
                    }
                  />
                  <InlineFieldError message={fieldErrors.category} />
                </View>
              </>
            )}
          </View>
        ) : null}
        {type === "transfer" ? (
          <View collapsable={false}>
            <AppText variant="heading" accessibilityRole="header">
              Transfer details
            </AppText>
            <View
              ref={(node) => setFieldAnchor("transferSource", node)}
              collapsable={false}
              style={{ marginBottom: theme.spacing.md }}
            >
              <DropdownField
                label="Source account"
                options={sortedTransferAccounts}
                selectedId={transfer.sourceAccountId}
                onSelect={(id) => {
                  setTransfer((t) => ({ ...t, sourceAccountId: id }));
                  clearFieldError("transferSource");
                }}
                disabled={loadingOptions}
                emptyMessage={
                  loadingOptions
                    ? "Loading accounts…"
                    : "No asset accounts available. Add or activate an asset account before retrying."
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
                onSelect={(id) => {
                  setTransfer((t) => ({ ...t, destinationAccountId: id }));
                  clearFieldError("transferDestination");
                }}
                disabled={loadingOptions}
                emptyMessage={
                  loadingOptions
                    ? "Loading accounts…"
                    : "No asset accounts available. Add or activate an asset account before retrying."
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
                ref={transferRateInputRef}
                label={`Exchange rate (${transferSource?.currency} to ${transferDestination?.currency})`}
                value={transfer.transferRate}
                onChangeText={(v) => {
                  setTransfer((t) => ({ ...t, transferRate: v }));
                  clearFieldError("transferRate");
                }}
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
                  ref={destinationAmountInputRef}
                  label={`Destination amount (${transferDestination?.currency})`}
                  value={transfer.destinationAmount}
                  onChangeText={(value) => {
                    setTransfer((current) => ({
                      ...current,
                      destinationAmount: value,
                    }));
                    clearFieldError("destinationAmount");
                  }}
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
                ref={feeAmountInputRef}
                label={`Transfer fee (optional, ${transferSource?.currency ?? "source currency"})`}
                value={transfer.feeAmount}
                onChangeText={(value) => {
                  setTransfer((current) => ({
                    ...current,
                    feeAmount: value,
                  }));
                  clearFieldError("feeAmount");
                }}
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
                    onSelect={(id) => {
                      setTransfer((current) => ({
                        ...current,
                        feeExpenseCategoryId: id,
                      }));
                      clearFieldError("feeCategory");
                    }}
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
        {moreDetailsOpen ? (
          <Animated.View
            style={{
              opacity: moreDetailsOpacity,
              transform: [{ translateY: moreDetailsTranslateY }],
            }}
          >
            <AppText variant="heading" accessibilityRole="header">
              Optional context
            </AppText>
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
          </Animated.View>
        ) : null}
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
          label="Continue to review"
          busy={saving || loadingOptions}
          disabled={
            loadingOptions ||
            entryOptionsRecovery !== null ||
            accounts.length === 0 ||
            ((type === "card-purchase" || type === "card-repayment") &&
              (sortedCardAccounts.length === 0 ||
                (type === "card-repayment" && sortedAssetAccounts.length === 0)))
          }
          onPress={() => {
            if (!validateDetailsForReview()) {
              return;
            }
            transitionEntryStage("review", {
              captureValid: true,
              detailsValid: true,
            });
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
          </Animated.View>
        ) : null}
        {entryStage === "review" ? (
          <Animated.View
            style={{
              opacity: stageOpacity,
              transform: [{ translateX: stageTranslateX }],
            }}
          >
            <AppText variant="heading" accessibilityRole="header">
              Review transaction
            </AppText>
            <AppText variant="caption">
              Confirm that these details are correct. Posting creates the transaction and balanced ledger entries together in one local operation.
            </AppText>
            <CardPreview
              label="Amount"
              value={formatMoney(
                parseExactMoney(
                  amount,
                  type === "transfer"
                    ? transferSource?.currency ?? workspace.currency
                    : workspace.currency,
                  type === "transfer"
                    ? transferSource?.scale ?? currencyScale(workspace.currency)
                    : currencyScale(workspace.currency),
                ).amountMinor,
                type === "transfer"
                  ? transferSource?.currency ?? workspace.currency
                  : workspace.currency,
                type === "transfer"
                  ? transferSource?.scale ?? currencyScale(workspace.currency)
                  : currencyScale(workspace.currency),
                workspace.numberFormat,
              )}
            />
            <CardPreview
              label="Currency"
              value={
                  type === "transfer"
                    ? transferSource?.currency ?? workspace.currency
                    : workspace.currency
              }
            />
            <CardPreview
              label="Type"
              value={type === "card-purchase"
                ? "Card purchase"
                : type === "card-repayment"
                  ? "Card repayment"
                  : type.charAt(0).toUpperCase() + type.slice(1)}
            />
            <CardPreview
              label="Merchant"
              value={merchant.trim() || "Not provided"}
            />
            {type === "transfer" ? (
              <>
                <CardPreview
                  label="From"
                  value={transferSource?.name ?? "Source account"}
                />
                <CardPreview
                  label="To"
                  value={transferDestination?.name ?? "Destination account"}
                />
                <CardPreview
                  label="Posting consequence"
                  value={`${formatMoney(
                    parseExactMoney(
                      amount,
                      transferSource?.currency ?? workspace.currency,
                      transferSource?.scale ?? currencyScale(workspace.currency),
                    ).amountMinor,
                    transferSource?.currency ?? workspace.currency,
                    transferSource?.scale ?? currencyScale(workspace.currency),
                    workspace.numberFormat,
                  )} leaves ${transferSource?.name ?? "the source account"}${
                    transfer.feeAmount.trim()
                      ? `; the fee leaves ${transferSource?.name ?? "the source account"}`
                      : ""
                  } and ${crossCurrency
                    ? `${transfer.destinationAmount.trim()} ${transferDestination?.currency ?? ""}`
                    : formatMoney(
                        parseExactMoney(
                          amount,
                          transferSource?.currency ?? workspace.currency,
                          transferSource?.scale ?? currencyScale(workspace.currency),
                        ).amountMinor,
                        transferDestination?.currency ?? transferSource?.currency ?? workspace.currency,
                        transferDestination?.scale ?? transferSource?.scale ?? currencyScale(workspace.currency),
                        workspace.numberFormat,
                      )
                  } arrives in ${transferDestination?.name ?? "the destination account"}.`}
                />
                {crossCurrency ? (
                  <>
                    <CardPreview
                      label="Exchange rate"
                      value={transfer.transferRate.trim() || "Not provided"}
                    />
                    <CardPreview
                      label="Destination amount"
                      value={`${transfer.destinationAmount.trim()} ${transferDestination?.currency ?? ""}`}
                    />
                  </>
                ) : null}
                {transfer.feeAmount.trim() ? (
                  <>
                    <CardPreview
                      label="Transfer fee"
                      value={`${transfer.feeAmount.trim()} ${transferSource?.currency ?? ""}`}
                    />
                    <CardPreview
                      label="Fee expense category"
                      value={entryOptionPathById(expenseCategories, transfer.feeExpenseCategoryId) ?? "Expense category"}
                    />
                  </>
                ) : null}
              </>
            ) : type === "card-purchase" ? (
              <>
                <CardPreview
                  label="Category"
                  value={entryOptionPathById(expenseCategories, categoryId) ?? "Category"}
                />
                <CardPreview
                  label="Card account"
                  value={accounts.find((item) => item.id === cardAccountId)?.name ?? "Card account"}
                />
                <CardPreview
                  label="Posting consequence"
                  value={`${formatMoney(
                    parseExactMoney(
                      amount,
                      workspace.currency,
                      currencyScale(workspace.currency),
                    ).amountMinor,
                    workspace.currency,
                    currencyScale(workspace.currency),
                    workspace.numberFormat,
                  )} is charged to ${accounts.find((item) => item.id === cardAccountId)?.name ?? "the card"}; ${entryOptionPathById(expenseCategories, categoryId) ?? "the expense category"} records the expense.`}
                />
              </>
            ) : type === "card-repayment" ? (
              <>
                <CardPreview
                  label="Card account"
                  value={accounts.find((item) => item.id === cardAccountId)?.name ?? "Card account"}
                />
                <CardPreview
                  label="Payment account"
                  value={accounts.find((item) => item.id === accountId)?.name ?? "Payment account"}
                />
                <CardPreview
                  label="Posting consequence"
                  value={`${formatMoney(
                    parseExactMoney(
                      amount,
                      accounts.find((item) => item.id === accountId)?.currency ?? workspace.currency,
                      accounts.find((item) => item.id === accountId)?.scale ?? currencyScale(workspace.currency),
                    ).amountMinor,
                    accounts.find((item) => item.id === accountId)?.currency ?? workspace.currency,
                    accounts.find((item) => item.id === accountId)?.scale ?? currencyScale(workspace.currency),
                    workspace.numberFormat,
                  )} leaves ${accounts.find((item) => item.id === accountId)?.name ?? "the payment account"} and reduces the ${accounts.find((item) => item.id === cardAccountId)?.name ?? "card"} liability.`}
                />
              </>
            ) : (
              <>
                <CardPreview
                  label={splitEnabled ? "Split categories" : "Category"}
                  value={splitEnabled
                    ? splitPreview?.splits?.map((split) =>
                        `${entryOptionPathById(activeCategories, split.categoryId) ?? "Category"}: ${formatMoney(
                          split.amountMinor,
                          workspace.currency,
                          currencyScale(workspace.currency),
                          workspace.numberFormat,
                        )}`,
                      ).join("; ") ?? "Allocations"
                    : entryOptionPathById(activeCategories, categoryId) ?? "Category"}
                />
                <CardPreview
                  label="Account"
                  value={accounts.find((item) => item.id === accountId)?.name ?? "Account"}
                />
                <CardPreview
                  label="Posting consequence"
                  value={type === "income"
                    ? `${formatMoney(
                        parseExactMoney(
                          amount,
                          workspace.currency,
                          currencyScale(workspace.currency),
                        ).amountMinor,
                        workspace.currency,
                        currencyScale(workspace.currency),
                        workspace.numberFormat,
                      )} enters ${accounts.find((item) => item.id === accountId)?.name ?? "the account"} and increases income in ${splitEnabled ? "the listed categories" : entryOptionPathById(activeCategories, categoryId) ?? "the income category"}.`
                    : `${formatMoney(
                        parseExactMoney(
                          amount,
                          workspace.currency,
                          currencyScale(workspace.currency),
                        ).amountMinor,
                        workspace.currency,
                        currencyScale(workspace.currency),
                        workspace.numberFormat,
                      )} leaves ${accounts.find((item) => item.id === accountId)?.name ?? "the account"} and is recorded as an expense against ${splitEnabled ? "the listed categories" : entryOptionPathById(activeCategories, categoryId) ?? "the expense category"}.`}
                />
                {paymentModeId ? (
                  <CardPreview
                    label="Payment mode"
                    value={paymentModes.find((item) => item.id === paymentModeId)?.name ?? "Payment mode"}
                  />
                ) : null}
              </>
            )}
            <CardPreview label="Date" value={displayCalendarDate(date, workspace.dateFormat)} />
            {note.trim() ? (
              <CardPreview label="Note" value={note.trim()} />
            ) : null}
            {pendingReceipts.length > 0 ? (
              <CardPreview
                label="Receipts"
                value={pendingReceipts.map((receipt) => receipt.fileName).join(", ")}
              />
            ) : (
              <CardPreview label="Receipts" value="No receipts attached" />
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
            {postingSuccess ? (
              <View
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={{
                  borderWidth: 1,
                  borderColor: theme.colors.success,
                  borderRadius: theme.radius.md,
                  padding: theme.spacing.md,
                  backgroundColor: theme.colors.surface,
                }}
              >
                <AppText
                  variant="heading"
                  color={theme.colors.success}
                  accessibilityRole="header"
                >
                  Transaction saved
                </AppText>
                {postingSuccessDetails ? (
                  <AppText variant="caption" color={theme.colors.success}>
                    {postingSuccessDetails.amountLabel} · {postingSuccessDetails.destinationLabel}
                  </AppText>
                ) : null}
              </View>
            ) : null}
            <Button
              label={postingSuccess ? "Transaction saved" : saving ? "Saving transaction…" : "Confirm and post"}
              busy={saving}
              disabled={saving || postingSuccess || loadingOptions || entryOptionsRecovery !== null}
              onPress={() => void submit()}
            />
            <Button
              label="Edit details"
              variant="secondary"
              disabled={saving || postingSuccess}
              onPress={() =>
                transitionEntryStage("details", {
                  captureValid: true,
                  detailsValid: true,
                })
              }
            />
            <Button
              label="Cancel"
              variant="secondary"
              disabled={saving || postingSuccess}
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
          </Animated.View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function ViewDateControl({
  date,
  dateFormat,
  onOpen,
  expanded,
  error,
}: {
  date: string;
  dateFormat: DateFormat;
  onOpen: () => void;
  expanded: boolean;
  error: string | undefined;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Financial date: ${displayCalendarDate(date, dateFormat)}. Choose date${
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
        <AppText>{displayCalendarDate(date, dateFormat)}</AppText>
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
  const reduceMotion = useReduceMotion();
  const opacity = useRef(new Animated.Value(message ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion || !message) {
      opacity.setValue(message ? 1 : 0);
      return;
    }
    opacity.setValue(0);
    Animated.timing(opacity, {
      toValue: 1,
      duration: getMotionDuration("immediate", false),
      easing: MOTION_EASING.decelerate,
      useNativeDriver: true,
    }).start();
  }, [message, opacity, reduceMotion]);
  if (!message) return null;
  return (
    <Animated.View style={{ opacity }}>
      <Text
        accessibilityRole="alert"
        accessibilityLiveRegion="assertive"
        style={{ color: theme.colors.danger, marginBottom: theme.spacing.md }}
      >
        {message}
      </Text>
    </Animated.View>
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
