// Audited west-facing curb to west-facing curb physical corridor.
export const civicFeeder=Object.freeze({
 "key": "city-physical-bus:apricot-civic-feeder",
 "name": "杏花北苑社区接驳",
 "mode": "公交",
 "color": "#22765c",
 "stops": [
  {
   "name": "喜乐市政厅",
   "i": 9397,
   "j": 11597,
   "theme": "市政花园与大学街",
   "city": 0
  },
  {
   "city": 0,
   "name": "杏花北苑",
   "hub": "喜乐市政厅",
   "i": 9403,
   "j": 11617,
   "n": 24
  }
 ],
 "bounds": {
  "west": 7891800,
  "east": 7901040,
  "north": 8348240,
  "south": 8365520
 },
 "turns": [
  [
   [
    9396,
    11597,
    [
     -1,
     0
    ],
    [
     0,
     -1
    ]
   ],
   [
    9396,
    11596,
    [
     0,
     -1
    ],
    [
     1,
     0
    ]
   ],
   [
    9404,
    11596,
    [
     1,
     0
    ],
    [
     0,
     1
    ]
   ],
   [
    9404,
    11617,
    [
     0,
     1
    ],
    [
     -1,
     0
    ]
   ]
  ],
  [
   [
    9396,
    11617,
    [
     -1,
     0
    ],
    [
     0,
     -1
    ]
   ],
   [
    9396,
    11596,
    [
     0,
     -1
    ],
    [
     1,
     0
    ]
   ],
   [
    9404,
    11596,
    [
     1,
     0
    ],
    [
     0,
     1
    ]
   ],
   [
    9404,
    11597,
    [
     0,
     1
    ],
    [
     -1,
     0
    ]
   ]
  ]
 ]
});

// Common-period full-footprint proof: no overlap with 杏花北苑 6 路.
export const civicFeederPhasePolicy=Object.freeze({offset:0,multiple:3,shortMs:140428.4492938785,baseCivicMs:343362.13293563586});
