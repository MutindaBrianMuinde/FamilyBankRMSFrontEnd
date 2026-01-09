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
} from "./chunk-MQJIQSO5.js";
import "./chunk-IJQ2IVWW.js";
import "./chunk-ONK2EIQB.js";
import {
  MatError,
  MatFormField,
  MatHint,
  MatLabel,
  MatPrefix,
  MatSuffix
} from "./chunk-PVYQBN7J.js";
import "./chunk-AMHJPXJD.js";
import "./chunk-6JNC74DY.js";
import "./chunk-R4QB32YE.js";
import "./chunk-SXHOICFD.js";
import {
  MatOptgroup,
  MatOption
} from "./chunk-L2BPDFLQ.js";
import "./chunk-CIIAVQP2.js";
import "./chunk-IBXQKRXQ.js";
import "./chunk-4TAUMJF3.js";
import "./chunk-5N2223VR.js";
import "./chunk-ET7NOJGW.js";
import "./chunk-WYYVDUNN.js";
import "./chunk-CO22ALTV.js";
import "./chunk-42FJBLFI.js";
import "./chunk-KG36FQWA.js";
import "./chunk-OZBEHPZ3.js";
import "./chunk-EHTLEV7B.js";
import "./chunk-IJLVUPZB.js";
import "./chunk-K3SDHGUS.js";
import "./chunk-P36SKQWJ.js";
import "./chunk-E2T25FIG.js";
import "./chunk-IZBMYZYM.js";
import "./chunk-3DHQMRM6.js";
import "./chunk-2O4WY5GE.js";
import "./chunk-7C4YZVMG.js";
import "./chunk-UTKD5KY5.js";
import "./chunk-W4GOSYWY.js";
import "./chunk-YW4RGGYS.js";
import "./chunk-GHYVO36C.js";
import "./chunk-IU2JLVPO.js";
import "./chunk-JXMBEYKJ.js";
import "./chunk-JGE6AJ7D.js";
import "./chunk-2XFMIBWV.js";
import "./chunk-VHMXPR4Y.js";
import "./chunk-5LNG2MHX.js";
import "./chunk-WPM5VTLQ.js";
import "./chunk-PEBH6BBU.js";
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
