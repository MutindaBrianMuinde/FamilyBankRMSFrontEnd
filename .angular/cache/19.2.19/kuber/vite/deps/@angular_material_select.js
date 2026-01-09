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
} from "./chunk-C3QZRAR7.js";
import "./chunk-IPUFYHHL.js";
import "./chunk-R4QB32YE.js";
import "./chunk-RBNGVV5R.js";
import {
  MatOptgroup,
  MatOption
} from "./chunk-EGIBU2ZS.js";
import "./chunk-7XJLSOKI.js";
import "./chunk-AYGVNB2V.js";
import "./chunk-VFRSD6JQ.js";
import "./chunk-ZVARYUW4.js";
import {
  MatError,
  MatFormField,
  MatHint,
  MatLabel,
  MatPrefix,
  MatSuffix
} from "./chunk-RGPGMIBT.js";
import "./chunk-Q3BSCFJE.js";
import "./chunk-KGYPQGZ7.js";
import "./chunk-NIVZFMTA.js";
import "./chunk-77AO2V2J.js";
import "./chunk-ANYTPKOJ.js";
import "./chunk-42FJBLFI.js";
import "./chunk-ET7NOJGW.js";
import "./chunk-42M7A7TU.js";
import "./chunk-7C4YZVMG.js";
import "./chunk-PBYZSV7D.js";
import "./chunk-LSTYNDCY.js";
import "./chunk-K3SDHGUS.js";
import "./chunk-UB54JV2K.js";
import "./chunk-WYYVDUNN.js";
import "./chunk-VX7J5HP3.js";
import "./chunk-A7QMV37U.js";
import "./chunk-2O4WY5GE.js";
import "./chunk-MS546ELS.js";
import "./chunk-HKOSBBP2.js";
import "./chunk-66XLVYJV.js";
import "./chunk-2A6MOXK5.js";
import "./chunk-R72SDXLY.js";
import "./chunk-P36SKQWJ.js";
import "./chunk-A5UO6MZV.js";
import "./chunk-YW4RGGYS.js";
import "./chunk-6OM6FCWC.js";
import "./chunk-UT62MKVE.js";
import "./chunk-VQ5CGFIK.js";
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
