import * as outcrop from './outcrop'
import * as traverse from './traverse'
import * as fossil from './fossil'
import * as stratum from './stratum'
import * as photo_doc from './photo_doc'
import * as sketch_map from './sketch_map'
import * as sample_bag from './sample_bag'
import * as strike_dip from './strike_dip'
import * as thin_section from './thin_section'
import * as geochem from './geochem'
import * as age_data from './age_data'
import * as contact from './contact'
import * as joint_set from './joint_set'
import * as fold_data from './fold_data'
import * as drill_log from './drill_log'
import * as map_sheet from './map_sheet'
import * as equip_calib from './equip_calib'
import * as field_log from './field_log'

const DOMAINS = {
  outcrop,
  traverse,
  fossil,
  stratum,
  photo_doc,
  sketch_map,
  sample_bag,
  strike_dip,
  thin_section,
  geochem,
  age_data,
  contact,
  joint_set,
  fold_data,
  drill_log,
  map_sheet,
  equip_calib,
  field_log,
}

export function domainFor(key: string) {
  const domain = DOMAINS[key as keyof typeof DOMAINS]
  if (!domain) throw new Error(`没有登记名为 ${key} 的本地领域模块`)
  return domain
}
