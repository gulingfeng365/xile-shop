// Node 24 adapter for the integration owner. Load and validate just one
// city's compressed street and construction shards, with no persistence.
import {national} from '../site/city2d-grid.js';
import data from './national-snapshot.mjs';
import {streetCity} from './national-street-pack.mjs';
import {prepareConstruction} from './national-construction-pack.mjs';
import {createCitySupply} from '../development/society/national-life/housing-source.mjs';
export async function loadCitySupply(city,directory='development/society/national-life/index'){
 if(!national||!Number.isSafeInteger(city)||city<0||city>=63)throw new RangeError('请在全国模式下指定 0 到 62 的城市序号');
 const profile=data.cities[city];
 return createCitySupply(profile,prepareConstruction(profile,streetCity(profile,directory),directory));
}
