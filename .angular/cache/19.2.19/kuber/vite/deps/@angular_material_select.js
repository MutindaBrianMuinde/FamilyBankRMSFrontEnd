import {
  MAT_SELECT_CONFIG,
  MAT_SELECT_SCROLL_STRATEGY,
  MAT_SELECT_SCROLL_STRATEGY_PROVIDER,
  MAT_SELECT_SCROLL_STRATEGY_PROVIDER_FACTORY,
  MAT_SELECT_TRIGGER,
  MatSelect,
  MatSelectChange,
  MatSelectModule,
  MatSelectTrigger
} from "./chunk-KMNG3RZI.js";
import "./chunk-GGWSZR2Z.js";
import "./chunk-D6JBKLPT.js";
import {
  MatError,
  MatFormField,
  MatHint,
  MatLabel,
  MatPrefix,
  MatSuffix
} from "./chunk-IZGYKLKW.js";
import "./chunk-KUCIY2QR.js";
import {
  MatOptgroup,
  MatOption
} from "./chunk-W2NJJUGX.js";
import "./chunk-7HMJCCLQ.js";
import "./chunk-QRHMY3W4.js";
import "./chunk-R4QB32YE.js";
import "./chunk-ODFMVTYD.js";
import "./chunk-SQ5BL3GS.js";
import "./chunk-2UVC3QH7.js";
import "./chunk-TUQDMGSF.js";
import "./chunk-ET7NOJGW.js";
import "./chunk-WYYVDUNN.js";
import "./chunk-KP6NWWKE.js";
import "./chunk-42FJBLFI.js";
import "./chunk-KCJLUTVO.js";
import "./chunk-OGLIN4SZ.js";
import "./chunk-K3SDHGUS.js";
import "./chunk-LZPYOYXD.js";
import "./chunk-KGEHNJBW.js";
import "./chunk-Y6X64EWU.js";
import "./chunk-76EOIZX3.js";
import "./chunk-UYROJAP3.js";
import "./chunk-7C4YZVMG.js";
import "./chunk-XCNGAQ5W.js";
import "./chunk-XYYY3AMM.js";
import "./chunk-J4PXISXK.js";
import "./chunk-2O4WY5GE.js";
import "./chunk-45VVHYTQ.js";
import "./chunk-3XZ5SQ7M.js";
import "./chunk-ZNJXPBM2.js";
import "./chunk-H3DGIEFF.js";
import "./chunk-V4QIZHIM.js";
import "./chunk-LMCZOZEN.js";
import "./chunk-WWUIM2AU.js";
import "./chunk-GYK3Q2BC.js";
import "./chunk-VMI3K6GE.js";
import "./chunk-5KXDAEEK.js";
import "./chunk-WD6C567C.js";
import "./chunk-HM5YLMWO.js";
import "./chunk-3OV72XIM.js";

// node_modules/@angular/material/fesm2022/select.mjs
var matSelectAnimations = {
  // Represents
  // trigger('transformPanelWrap', [
  //   transition('* => void', query('@transformPanel', [animateChild()], {optional: true})),
  // ])
  /**
   * This animation ensures the select's overlay panel animation (transformPanel) is called when
   * closing the select.
   * This is needed due to https://github.com/angular/angular/issues/23302
   */
  transformPanelWrap: {
    type: 7,
    name: "transformPanelWrap",
    definitions: [{
      type: 1,
      expr: "* => void",
      animation: {
        type: 11,
        selector: "@transformPanel",
        animation: [{
          type: 9,
          options: null
        }],
        options: {
          optional: true
        }
      },
      options: null
    }],
    options: {}
  },
  // Represents
  // trigger('transformPanel', [
  //   state(
  //     'void',
  //     style({
  //       opacity: 0,
  //       transform: 'scale(1, 0.8)',
  //     }),
  //   ),
  //   transition(
  //     'void => showing',
  //     animate(
  //       '120ms cubic-bezier(0, 0, 0.2, 1)',
  //       style({
  //         opacity: 1,
  //         transform: 'scale(1, 1)',
  //       }),
  //     ),
  //   ),
  //   transition('* => void', animate('100ms linear', style({opacity: 0}))),
  // ])
  /** This animation transforms the select's overlay panel on and off the page. */
  transformPanel: {
    type: 7,
    name: "transformPanel",
    definitions: [{
      type: 0,
      name: "void",
      styles: {
        type: 6,
        styles: {
          opacity: 0,
          transform: "scale(1, 0.8)"
        },
        offset: null
      }
    }, {
      type: 1,
      expr: "void => showing",
      animation: {
        type: 4,
        styles: {
          type: 6,
          styles: {
            opacity: 1,
            transform: "scale(1, 1)"
          },
          offset: null
        },
        timings: "120ms cubic-bezier(0, 0, 0.2, 1)"
      },
      options: null
    }, {
      type: 1,
      expr: "* => void",
      animation: {
        type: 4,
        styles: {
          type: 6,
          styles: {
            opacity: 0
          },
          offset: null
        },
        timings: "100ms linear"
      },
      options: null
    }],
    options: {}
  }
};
export {
  MAT_SELECT_CONFIG,
  MAT_SELECT_SCROLL_STRATEGY,
  MAT_SELECT_SCROLL_STRATEGY_PROVIDER,
  MAT_SELECT_SCROLL_STRATEGY_PROVIDER_FACTORY,
  MAT_SELECT_TRIGGER,
  MatError,
  MatFormField,
  MatHint,
  MatLabel,
  MatOptgroup,
  MatOption,
  MatPrefix,
  MatSelect,
  MatSelectChange,
  MatSelectModule,
  MatSelectTrigger,
  MatSuffix,
  matSelectAnimations
};
//# sourceMappingURL=@angular_material_select.js.map
