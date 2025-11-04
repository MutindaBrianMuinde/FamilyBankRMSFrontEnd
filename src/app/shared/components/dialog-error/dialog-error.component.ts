import {
  Component,
  ElementRef,
  Inject,
  OnInit,
  ViewChild,
} from "@angular/core";
// @ts-ignore
import pdfMake from "pdfmake/build/pdfmake";
// @ts-ignore
import pdfFonts from "pdfmake/build/vfs_fonts";
import { MAT_LEGACY_DIALOG_DATA as MAT_DIALOG_DATA } from "@angular/material/legacy-dialog";

pdfMake.vfs = pdfFonts.pdfMake.vfs;

@Component({
    selector: "app-dialog-error",
    templateUrl: "./dialog-error.component.html",
    styleUrls: ["./dialog-error.component.sass"],
    standalone: false
})
export class DialogErrorComponent implements OnInit {
  @ViewChild("error", { static: false }) content: ElementRef;

  constructor(@Inject(MAT_DIALOG_DATA) public data) {}

  ngOnInit(): void {}

  downloadAsPDF() {
    console.log(this.content.nativeElement.innerHTML);
    const pdfContent = {
      pageMargins: [40, 110, 40, 60],
      content: [
        {
          text: [
            {
              text: "The following Exceptions failed to verify: ",
              color: "red",
            },
          ],
          style: "header",
        },
        {
          table: {
            widths: ["*", "*", "*", "*"],
            body: [
              [
                { text: 'RRN', style: 'tableHeader' },
                { text: 'Terminal ID', style: 'tableHeader' },
                { text: 'Reason', style: 'tableHeader' },
              ],
              ...this.data.map((dt) => [dt.rrn, dt.terminalId, dt.message]),
            ],
          },
          layout: {
            fillColor: function (rowIndex: any, node: any, columnIndex: any) {
              return rowIndex % 2 === 0 ? '#CCCCCC' : null;
            },
          },
        },
      ],
    };
    pdfMake.createPdf(pdfContent).download("Error.pdf");
  }
}
