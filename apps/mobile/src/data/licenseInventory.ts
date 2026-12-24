export type LicenseInventoryEntry = {
  name: string;
  license: string;
  use: string;
};

export const directDependencyInventory: readonly LicenseInventoryEntry[] = [
  { name: "@expense/database", license: "Repository-owned", use: "SQLite database adapter" },
  { name: "@expense/domain", license: "Repository-owned", use: "Finance domain types" },
  { name: "@expense/import-export", license: "Repository-owned", use: "CSV and report export adapters" },
  { name: "@expense/ledger", license: "Repository-owned", use: "Immutable journal construction" },
  { name: "@expense/reporting", license: "Repository-owned", use: "Ledger-derived reports" },
  { name: "@expense/sync-contracts", license: "Repository-owned", use: "Local-only sync contract" },
  { name: "@expense/ui", license: "Repository-owned", use: "Shared accessible React Native UI" },
  { name: "@expense/validation", license: "Repository-owned", use: "Input validation" },
  { name: "@expo/vector-icons", license: "MIT", use: "Bundled app icons" },
  { name: "@react-native-async-storage/async-storage", license: "MIT", use: "Device preferences storage" },
  { name: "@react-native-community/datetimepicker", license: "MIT", use: "Native date selection" },
  { name: "@react-navigation/bottom-tabs", license: "MIT", use: "Primary tab navigation" },
  { name: "@react-navigation/native", license: "MIT", use: "Navigation composition" },
  { name: "@react-navigation/native-stack", license: "MIT", use: "Stack navigation" },
  { name: "expo", license: "MIT", use: "Expo runtime" },
  { name: "expo-asset", license: "MIT", use: "Bundled asset loading" },
  { name: "expo-constants", license: "MIT", use: "Native app metadata" },
  { name: "expo-crypto", license: "MIT", use: "Local backup and media digests" },
  { name: "expo-document-picker", license: "MIT", use: "Local backup file selection" },
  { name: "expo-file-system", license: "MIT", use: "Temporary and local files" },
  { name: "expo-font", license: "MIT", use: "Bundled font loading" },
  { name: "expo-image-picker", license: "MIT", use: "Receipt and attachment selection" },
  { name: "expo-navigation-bar", license: "MIT", use: "Android navigation presentation" },
  { name: "expo-sharing", license: "MIT", use: "Native backup and export sharing" },
  { name: "expo-sqlite", license: "MIT", use: "On-device SQLite storage" },
  { name: "expo-status-bar", license: "MIT", use: "Status-bar presentation" },
  { name: "pdf-lib", license: "MIT", use: "PDF report generation" },
  { name: "@pdf-lib/fontkit", license: "MIT", use: "Unicode PDF font embedding" },
  { name: "react", license: "MIT", use: "UI runtime" },
  { name: "react-dom", license: "MIT", use: "Web rendering adapter" },
  { name: "react-native", license: "MIT", use: "Native UI runtime" },
  { name: "react-native-safe-area-context", license: "MIT", use: "Safe-area layout" },
  { name: "react-native-screens", license: "MIT", use: "Native navigation screens" },
  { name: "react-native-svg", license: "MIT", use: "Vector assets" },
  { name: "react-native-web", license: "MIT", use: "Web platform adapter" },
  { name: "xlsx", license: "Apache-2.0", use: "XLSX report generation" },
  { name: "Noto Sans Regular", license: "SIL Open Font License 1.1", use: "Bundled Unicode export and app font resource" },
];

export const bundledFontLicenseText = `SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide development of collaborative font projects, to support the font creation efforts of academic and linguistic communities, and to provide a free and open framework in which fonts may be shared and improved in partnership with others.

The OFL allows the licensed fonts to be used, studied, modified and redistributed freely as long as they are not sold by themselves. The fonts, including any derivative works, can be bundled, embedded, redistributed and/or sold with any software provided that any reserved names are not used by derivative works. The fonts and derivatives, however, cannot be released under any other type of license. The requirement for fonts to remain under this license does not apply to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright Holder(s) under this license and clearly marked as such. This may include source files, build scripts and documentation.
"Reserved Font Name" refers to any names specified as such after the copyright statement(s).
"Original Version" refers to the collection of Font Software components as distributed by the Copyright Holder(s).
"Modified Version" refers to any derivative made by adding to, deleting, or substituting — in part or in whole — any of the components of the Original Version, by changing formats or by porting the Font Software to a new environment.
"Author" refers to any designer, engineer, programmer, technical writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining a copy of the Font Software, to use, study, copy, merge, embed, modify, redistribute, and sell modified and unmodified copies of the Font Software, subject to the following conditions:
1) Neither the Font Software nor any of its individual components, in Original or Modified Versions, may be sold by itself.
2) Original or Modified Versions of the Font Software may be bundled, redistributed and/or sold with any software, provided that each copy contains the above copyright notice and this license. These can be included either as stand-alone text files, human-readable headers or in the appropriate machine-readable metadata fields within text or binary files as long as those fields can be easily viewed by the user.
3) No Modified Version of the Font Software may use the Reserved Font Name(s) unless explicit written permission is granted by the corresponding Copyright Holder. This restriction only applies to the primary font name as presented to the users.
4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font Software shall not be used to promote, endorse or advertise any Modified Version, except to acknowledge the contribution(s) of the Copyright Holder(s) and the Author(s) or with their explicit written permission.
5) The Font Software, modified or unmodified, in part or in whole, must be distributed entirely under this license, and must not be distributed under any other license. The requirement for fonts to remain under this license does not apply to any document created using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM OTHER DEALINGS IN THE FONT SOFTWARE.`;
