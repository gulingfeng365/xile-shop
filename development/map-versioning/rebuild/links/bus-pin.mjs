// Detached release candidate. The default remains closed. Only the deployment
// owner may inject candidateBusTablePin into linkStep({busTablePin,read,...})
// after validating the operator release and binding the private assets.
// The loader never reads its trust anchor from a mutable asset directory.
export const candidateBusTablePin=Object.freeze({
  pin:Object.freeze({world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,
    revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',
    manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'}),
  key:'links/bus-map/manifest.json',bytes:417730,
  digest:'5bd14c56ef1666bff6180dbdd5f8b0e7cc77ab06deba90cef31da29fa82bfec5'
});

export const busTablePin=null;
