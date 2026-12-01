export interface UIInspectorOptions {
  shortcut?: string | null;
  selectors?: string[];
  nameAttr?: string | null;
  srcAttr?: string | null;
  ignore?: string[];
  maxOutlines?: number;
  maxScanMs?: number;
  scripts?: ((url: string) => boolean) | null;
  onCopy?: ((text: string) => void) | null;
  onToggle?: ((isOn: boolean) => void) | null;
  tree?: boolean;
}

export interface UIInspectorColorInfo {
  hex: string;
  rgb: string;
  from: string | null;
  vars: string[];
  el?: Element;
  selector?: string;
}

export interface UIInspectorMatchedRule {
  file: string;
  selector: string;
  props: number;
  style: CSSStyleDeclaration;
  cond: boolean;
}

export interface UIInspectorInfo {
  el: Element;
  name: string;
  kind: 'button' | 'field' | 'link' | 'block';
  tag: string;
  id: string;
  classes: string[];
  text: string;
  path: string;
  src: string;
  width: number;
  height: number;
  bg: UIInspectorColorInfo;
  bgStates: Partial<Record<'hover' | 'active', UIInspectorColorInfo>>;
  color: UIInspectorColorInfo;
  fontFamily: string;
  fontFamilyFull: string;
  fontSize: string;
  fontWeight: string;
  lineHeight: string;
  padding: string;
  margin: string;
  border: string;
  borderRadius: string;
  display: string;
  rules: UIInspectorMatchedRule[];
  colorVars: Array<{ name: string; hex: string }>;
  code?: string[];
}

export interface UIInspectorAPI {
  init(options?: UIInspectorOptions): UIInspectorAPI;
  enable(): void;
  disable(): void;
  toggle(): void;
  destroy(): void;
  select(element: Element): void;
  info(): UIInspectorInfo | null;
  isOn(): boolean;
  formatForAI(info: UIInspectorInfo): string;
  formatDetails(info: UIInspectorInfo): string;
  isCovered(element: Element): boolean;
  editCount(): number;
}

declare const UIInspector: UIInspectorAPI;
export default UIInspector;
export as namespace UIInspector;
