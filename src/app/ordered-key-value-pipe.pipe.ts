import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
    name: 'orderedKeyValuePipe',
    standalone: false
})
export class OrderedKeyValuePipePipe implements PipeTransform {

  transform(obj: Object): Array<any> {
    const keys = Object.keys(obj);
    const entries = [];
    for (const key of keys) {
      entries.push({ key, value: obj[key] });
    }
    return entries;
  }

}
