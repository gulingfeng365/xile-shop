// SHA pins generated from actual #1311 base+writer DDL and additive family
// first-observation DDL using native SQLite. R857's 43 base objects matched
// exactly; remaining 27 are NOT assumed installed.
export const regionalFenceManifest=Object.freeze([
  {
    "name": "world63_region_existing_motion_fence_v1",
    "type": "trigger",
    "sha": "be8db523bc1397b6d33605382784d310e03829f5db225aee512c04dfa676acd4"
  },
  {
    "name": "world63_region_existing_motion_invalidates_v1",
    "type": "trigger",
    "sha": "226462058601114a4a6c2274dbd5375a48167c8bd639cfe5906c17cc7b3d7aea"
  },
  {
    "name": "world63_region_family_live_fence_delete_v2",
    "type": "trigger",
    "sha": "a5cfa3dd3a8db295a16011ca1989cd19dc1ed7ee7b607b48dc501b216d502c04"
  },
  {
    "name": "world63_region_family_live_fence_insert_v2",
    "type": "trigger",
    "sha": "44b106dc6a08cb2675f66c1121c8e31e4086bc89b84d85126fd9f194bd8f9fa4"
  },
  {
    "name": "world63_region_family_live_fence_update_v2",
    "type": "trigger",
    "sha": "5a4a2f6b0956e11af7c95a5596a2940bfa74d35508359f951146db169437df08"
  },
  {
    "name": "world63_region_family_npc_park_fence_delete_v2",
    "type": "trigger",
    "sha": "5634b662a55fbaa2a16982997f23112874eac51d0a88727fe8877c3a4820c413"
  },
  {
    "name": "world63_region_family_npc_park_fence_insert_v2",
    "type": "trigger",
    "sha": "541d17a1dc58a6f9e72ea822f7ecac5ca49f431986caadc39abcf99c4cea88aa"
  },
  {
    "name": "world63_region_family_npc_park_fence_update_v2",
    "type": "trigger",
    "sha": "a0506ce269184678502e4000342d712e49fe3908fb473eabf66a96aee0c2a38b"
  },
  {
    "name": "world63_region_frame_apply_v1",
    "type": "trigger",
    "sha": "f4a2090785e4e0d94b5edba182d3963e02c7104d49184358572db14484c93636"
  },
  {
    "name": "world63_region_frame_event_no_delete_v1",
    "type": "trigger",
    "sha": "11a81a13d44e6d3f8417d5609b851297484a6efaab5dea76c738a7221d817741"
  },
  {
    "name": "world63_region_frame_event_no_update_v1",
    "type": "trigger",
    "sha": "50faf1fb86685933f0d185a2e687aac3a19ecbe1c878e88fe77e17f3579fa04e"
  },
  {
    "name": "world63_region_frame_event_v1",
    "type": "table",
    "sha": "bc4ef3d9325f9b5022ae5b3333a332a81e35e7e785e2e7e145240bad49ace448"
  },
  {
    "name": "world63_region_frame_head_insert_guard_v1",
    "type": "trigger",
    "sha": "76c2463b081e138b6245be90470ade83d14f0a9e7326edaf7a7899e7c4b0f74c"
  },
  {
    "name": "world63_region_frame_head_no_delete_v1",
    "type": "trigger",
    "sha": "eb2e404ae36f245636e4f6133ac8cbc2ccede51f1d26e875b3478e55493869b4"
  },
  {
    "name": "world63_region_frame_head_update_guard_v1",
    "type": "trigger",
    "sha": "79afdfe9316ad0988f58c535ade35ae581d5de15b057e64014bc735f6d6eab72"
  },
  {
    "name": "world63_region_frame_head_v1",
    "type": "table",
    "sha": "ac4d8eb20efb217d0e1c03a85f025f4cf65e622061fbd7306ee9448988b23094"
  },
  {
    "name": "world63_region_frame_insert_guard_v1",
    "type": "trigger",
    "sha": "66f436d7653bc9e317062e258ddbd2926e18741ab13c502710febef7c3d7bf32"
  },
  {
    "name": "world63_region_frame_spatial_v1",
    "type": "index",
    "sha": "05a7a888953878278dba1cfed859971cf8bb36475c91df9e05ec84c86eecd865"
  },
  {
    "name": "world63_region_lease_cell_lookup_v1",
    "type": "index",
    "sha": "3c2567c8490a0f9ea5bcced39b9c93e17e356de637e28d36120185ff2d6358fa"
  },
  {
    "name": "world63_region_lease_cell_no_delete_v1",
    "type": "trigger",
    "sha": "0e79fb040814e65d96c643a87c1921617dc1b3d77f376d9366b1f27c9952f923"
  },
  {
    "name": "world63_region_lease_cell_no_update_v1",
    "type": "trigger",
    "sha": "6bc200b39e9267caf86b59dfcc563a7a4d2e13ac4a92356bbc79aa5be64c7c77"
  },
  {
    "name": "world63_region_lease_cell_v1",
    "type": "table",
    "sha": "4bdf9c5bd7722c2486aca2d3599026be359c3d869c92204dfcbff8fd0170cdf8"
  },
  {
    "name": "world63_region_lease_insert_apply_v1",
    "type": "trigger",
    "sha": "f24e90af005bf0317fcda42b4f6c78c23fbdb65fcccc61db6f3c0dacf463b109"
  },
  {
    "name": "world63_region_lease_insert_guard_v1",
    "type": "trigger",
    "sha": "16586187eb05329f979f0ba8a372e9a0b7de08b78bd88f03c1dfebb480ca1d05"
  },
  {
    "name": "world63_region_lease_intent_guard_v1",
    "type": "trigger",
    "sha": "3b274bef04beaac604957b58a04c6633b9a1e85fcae3eec06a6035d9dd4cac82"
  },
  {
    "name": "world63_region_lease_intent_no_delete_v1",
    "type": "trigger",
    "sha": "64516384f01356e95d5cfc352b41ce1f3987b8c2fbb90781520dfcd9575615bc"
  },
  {
    "name": "world63_region_lease_intent_no_update_v1",
    "type": "trigger",
    "sha": "04ddfe3eea6658ba30c63c77da7b293aa1b5cba8227cd3063e24f440f17c631d"
  },
  {
    "name": "world63_region_lease_intent_v1",
    "type": "table",
    "sha": "7846569f45d1f2dc27974ce96392c0cb8a96f52fee0a3aa7dad45020d7c9ba0b"
  },
  {
    "name": "world63_region_lease_no_delete_v1",
    "type": "trigger",
    "sha": "11ad7be529fc56871df42e01abff3536cae38598a573e8bf9a996d8f5c94588b"
  },
  {
    "name": "world63_region_lease_no_update_v1",
    "type": "trigger",
    "sha": "af808c1b1fb57556690cdcb6e579488904e1a7c1dad0fdba6689f56b128fcde3"
  },
  {
    "name": "world63_region_lease_outcome_apply_v1",
    "type": "trigger",
    "sha": "c2e34a152982dd252f70df468d46ffda2ed0656d6f2945af6a18aa400218d6b2"
  },
  {
    "name": "world63_region_lease_outcome_guard_v1",
    "type": "trigger",
    "sha": "1f60619a2a63e6915da865c2ad8c6a28de5f78a1ea8e39cbecd8fd6dec59eaa3"
  },
  {
    "name": "world63_region_lease_outcome_no_delete_v1",
    "type": "trigger",
    "sha": "b31f55a0f4b009eac54184c98c70515243672e3dfaa7da69d8baceffea820d60"
  },
  {
    "name": "world63_region_lease_outcome_no_update_v1",
    "type": "trigger",
    "sha": "919648625c29d044be8042c8f9e314746615fcf54d630ab1b3d93d0ee6f4d030"
  },
  {
    "name": "world63_region_lease_outcome_v1",
    "type": "table",
    "sha": "91d8c10a44a54b98deea88faebc0050da21341f9686405d7c1d9ff562ef2b680"
  },
  {
    "name": "world63_region_lease_v1",
    "type": "table",
    "sha": "b9e6de365fe8faf48f36791fa355b4bcaee5acd816e544c978b27987dfb53cac"
  },
  {
    "name": "world63_region_observation_v1",
    "type": "table",
    "sha": "b7038a6c403ffe90874e7697b3c933a3e83adc2a1ba7fac8b6499541ce42605b"
  },
  {
    "name": "world63_region_observe_motion_v1",
    "type": "trigger",
    "sha": "6f27ce3688c35b41fb7f61817f918818062939302a6a8dcc4c9da0494924a965"
  },
  {
    "name": "world63_region_park_delete_fence_v1",
    "type": "trigger",
    "sha": "2b9e513ee3effc7a31ee0a249fb51d4a5c49081497206a87d87d06c0c6b94ebf"
  },
  {
    "name": "world63_region_park_delete_invalidates_v1",
    "type": "trigger",
    "sha": "b94b3d49bf362c1bb37eee8bf13fd307f17f40d4dff96ff21fc55ea581a69c02"
  },
  {
    "name": "world63_region_park_insert_fence_v1",
    "type": "trigger",
    "sha": "0a4a8eaba098d5b10cc40755d3d13dce1a2868259689db25378d51c65a52dd27"
  },
  {
    "name": "world63_region_park_insert_invalidates_v1",
    "type": "trigger",
    "sha": "0e35e5932db4014e0a1a1da949f3fd43f1bd225da5098f85e2d1ee482f018a1c"
  },
  {
    "name": "world63_region_park_update_fence_v1",
    "type": "trigger",
    "sha": "3dc16de5f9c17ddae4030a32578fdc9e060deffb6adeb183915d87711c1c9e41"
  },
  {
    "name": "world63_region_park_update_invalidates_v1",
    "type": "trigger",
    "sha": "d3d88160f6740530ac589f34f8a1b3d28342a586de36ff3e080108e6144e1ff4"
  },
  {
    "name": "world63_region_pending_v1",
    "type": "index",
    "sha": "7e003725ad2539d6150527e7ea79dce993c88e14d9c3e4abaab341045eedbe7d"
  },
  {
    "name": "world63_region_source_watermark_insert_guard_v1",
    "type": "trigger",
    "sha": "d37b4a70b585cab8d45eaa624b2f03759405ffa04b07006c28656a5ea9a1ad17"
  },
  {
    "name": "world63_region_source_watermark_invalidate_insert_v1",
    "type": "trigger",
    "sha": "a6acf63288dd0939b18bd5646ef11887498151d4409e6fbfd2dd6aca8f2c9e5b"
  },
  {
    "name": "world63_region_source_watermark_invalidate_update_v1",
    "type": "trigger",
    "sha": "e381c4d1b74ff5cb184aefb94e5d55005ed018b795e1e5d4a2e0c2ebe0a67d53"
  },
  {
    "name": "world63_region_source_watermark_no_delete_v1",
    "type": "trigger",
    "sha": "6d51d2d7a82daaf2d117ce298d136a5a31c46c9cb9f8ce021b41ac4e00c414c8"
  },
  {
    "name": "world63_region_source_watermark_spatial_v1",
    "type": "index",
    "sha": "71332f7592fd5736fdb7e0a25afe2feca93ede289025a20c18bd6e99520714d8"
  },
  {
    "name": "world63_region_source_watermark_update_guard_v1",
    "type": "trigger",
    "sha": "643e6fe8136990fe912c1272209080eede4345868d2e1c769a53822d6f8ae49f"
  },
  {
    "name": "world63_region_source_watermark_v1",
    "type": "table",
    "sha": "79a5a40ee138fd0d88843a594925834f0bf2bdaa918122ebb92236b1cb64cde6"
  },
  {
    "name": "world63_writer_society_entities_delete_v1",
    "type": "trigger",
    "sha": "22ffcd2956ff98c14c547cb4a70a42cc43d8a6ea7809ed34274b5d3d101a29eb"
  },
  {
    "name": "world63_writer_society_entities_insert_v1",
    "type": "trigger",
    "sha": "cdbc3dba541a0730992e54a30534d2447a307429bb4a2592085200b50ccaf3ac"
  },
  {
    "name": "world63_writer_society_entities_update_v1",
    "type": "trigger",
    "sha": "bf3ae786b928743115219e7a045a40d8f57cc8eab2ec82831514318bc9b35097"
  },
  {
    "name": "world63_writer_society_outfits_delete_v1",
    "type": "trigger",
    "sha": "23f086b2e54f9083526436eee6968c10a939618d406c5ae19170904ccacfe7a9"
  },
  {
    "name": "world63_writer_society_outfits_insert_v1",
    "type": "trigger",
    "sha": "89b9dc1b528ca01ac0d8f6ead311c6a4971496de89d9214dda653cefe38b7d85"
  },
  {
    "name": "world63_writer_society_outfits_update_v1",
    "type": "trigger",
    "sha": "04227eb419e9b29255439c10bb88417b649eb62b2f7e102fe397fef402f3835e"
  },
  {
    "name": "world63_writer_society_presence_delete_v1",
    "type": "trigger",
    "sha": "5121be7f49437158fcfc4cfb8b7b6d72461a41322c268afa8befbbad575e58ff"
  },
  {
    "name": "world63_writer_society_presence_insert_v1",
    "type": "trigger",
    "sha": "4c681303d251a5e1d93735e65d37afb65dfc959d2d8fe9b0d3ea192c0a9f153f"
  },
  {
    "name": "world63_writer_society_presence_update_v1",
    "type": "trigger",
    "sha": "5ce4caaaaf14eb1874198ae000d98785f6b0644a1282fd7d71b53009e56917f3"
  },
  {
    "name": "world63_writer_society_world_delete_v1",
    "type": "trigger",
    "sha": "b51d6a36e170fbab0fe22f624a452a1a95cb4189f0c398e059449fbbe186c71b"
  },
  {
    "name": "world63_writer_society_world_insert_v1",
    "type": "trigger",
    "sha": "4204a1e865bf58ea6da974cd63b084ebc7cae7ea47b5fc4fa8da9573d9957dad"
  },
  {
    "name": "world63_writer_society_world_update_v1",
    "type": "trigger",
    "sha": "f8c9d654ca47eeb834d128499b3f21c7ef46239ca94f5db57c635695fa9a010f"
  },
  {
    "name": "world63_writer_world63_bus_motion_delete_v1",
    "type": "trigger",
    "sha": "259398f2c5da117a1ccfc5c5dc017d87a7494f68584dffa60242da86dae47ce4"
  },
  {
    "name": "world63_writer_world63_bus_motion_insert_v1",
    "type": "trigger",
    "sha": "b267421a421e8a98571e62440ca4f7024c42b37892388712a545c8269a7783ca"
  },
  {
    "name": "world63_writer_world63_bus_motion_update_v1",
    "type": "trigger",
    "sha": "1d72a2994bb600e41e892e7f213c2c5861830260f5c5bde48a18c767403d0f1e"
  },
  {
    "name": "world63_writer_world63_bus_vehicle_frames_delete_v1",
    "type": "trigger",
    "sha": "0c1a1b568cd63f7b447082e9728ad9a49449cf67e943a649355a0d18a18849ac"
  },
  {
    "name": "world63_writer_world63_bus_vehicle_frames_insert_v1",
    "type": "trigger",
    "sha": "11093224ce205e98cdc70c76f4a2cca5155625130e39d8f1d0ec4eac6f9dbb78"
  },
  {
    "name": "world63_writer_world63_bus_vehicle_frames_update_v1",
    "type": "trigger",
    "sha": "65211b1d9950a67374754323dafd91c82b808f704eddea67a12f4f1d40729ca2"
  }
].map(Object.freeze));
