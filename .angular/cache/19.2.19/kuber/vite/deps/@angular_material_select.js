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
} from "./chunk-Q3DJTHRZ.js";
import "./chunk-K3SDHGUS.js";
import "./chunk-R4QB32YE.js";
import "./chunk-JO5HQW45.js";
import "./chunk-XHCRXYGX.js";
import "./chunk-P36SKQWJ.js";
import {
  MatOptgroup,
  MatOption
} from "./chunk-DWLWKLFV.js";
import "./chunk-UXFJSLB7.js";
import "./chunk-TOG77M5Q.js";
import "./chunk-YC5OSBQH.js";
import "./chunk-B46SGGQ7.js";
import "./chunk-RN56QMQU.js";
import "./chunk-57SVNJHQ.js";
import "./chunk-EIHGGFL5.js";
import {
  MatError,
  MatFormField,
  MatHint,
  MatLabel,
  MatPrefix,
  MatSuffix
} from "./chunk-IF3JSAZQ.js";
import "./chunk-Q5LSGCXL.js";
import "./chunk-V3OYEYJT.js";
import "./chunk-42FJBLFI.js";
import "./chunk-ET7NOJGW.js";
import "./chunk-SARYMMCF.js";
import "./chunk-EXNOA52S.js";
import "./chunk-KIREG4VA.js";
import "./chunk-NELLLRGV.js";
import "./chunk-BPANZITS.js";
import "./chunk-WYYVDUNN.js";
import "./chunk-7C4YZVMG.js";
import "./chunk-MDKK5J4R.js";
import "./chunk-I4QMMAFY.js";
import "./chunk-VWS6TYW2.js";
import "./chunk-2O4WY5GE.js";
import "./chunk-YW4RGGYS.js";
import "./chunk-JY2MFBG3.js";
import "./chunk-DOXMFOMI.js";
import "./chunk-O554LYUN.js";
import "./chunk-CPITCXGJ.js";
import "./chunk-KDLVY76H.js";
import "./chunk-5PIE434L.js";
import "./chunk-WR6H3PML.js";
import "./chunk-PEBH6BBU.js";
import "./chunk-WPM5VTLQ.js";
import "./chunk-4S3KYZTJ.js";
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
