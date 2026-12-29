// Replaying the original surveys must keep the original shaft sites, stop
// numbers and lines. These three old destinations were accommodation, even
// though the source zoning was retail. Replace only the public destination.
// The compiler independently rechecks both directions against the map.
// A new survey may already omit inns. Preserve the original approach
// reference for the five local reservations only, never as a destination.
const references=new Map([
  ['xlb-yd-xl-05-village-0122-5a','road-1183247866'],
  ...['57','7s','27','8e'].map(n=>['xlb-yd-xl-05-dispersed-0011-'+n,'road-1086767938'])
]);
const corrections=new Map([
  ['YD-XL-05-D03/road-1183247866','road-1183247865'], // 椰风港集市
  ['YD-XL-05-D04/road-1086767938','road-1086767937'], // 茶山驿集市
  ['YD-XL-XLC-YX/road-972792490','road-968959560']    // 杏鹿面包坊
]);
export function surveyReferenceId(district,source,goal){
  const old=references.get(source);
  return old&&surveyStoreId(district,old)===goal?old:goal;
}
export function surveyStoreId(district,old){
  return corrections.get(district+'/'+old)??old;
}

// House serials (base 36) from the remeasurement of every home in the
// 800 m catchments of all legacy lodgings. These doors were reachable
// only to a guest house on foot. They can use existing local platforms.
// No position, travel time, operational status or route is read from here.
export function lodgingFollowup(){
  return [
    ['YD-XL-05-D03','YD-XL-05/village/0122','5a','1r 1s 2j 2k 2w 3l 3m 3u 3v 5v 66'],
    ['YD-XL-05-D04','YD-XL-05/dispersed/0011','27','w x 18 39 4w 8b 8c a3'],
    ['YD-XL-05-D04','YD-XL-05/dispersed/0011','8e','13 68 69 9n 9o a5']
  ];
}
