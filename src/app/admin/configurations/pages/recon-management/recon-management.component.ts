import { Component, OnInit } from '@angular/core';

@Component({
    selector: 'app-recon-management',
    templateUrl: './recon-management.component.html',
    styleUrls: ['./recon-management.component.sass'],
    standalone: false
})
export class ReconManagementComponent implements OnInit {
  title:string;

  constructor() { }

  ngOnInit(): void {
  }

}
