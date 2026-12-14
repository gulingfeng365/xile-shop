
WITH owner_filter(owner_id,npc_floor) AS(VALUES(?,?)),
 already AS(
   SELECT MAX((SELECT npc_floor FROM owner_filter),1000005,COALESCE(MAX(number),0)) floor
   FROM xile_player_identity_number WHERE sequence_at_assignment>5
 ),
 missing AS(
 SELECT n.user_id,n.public_uid,
 SUM(CASE WHEN n.public_uid>5 THEN 1 ELSE 0 END) OVER (ORDER BY n.public_uid) as after_five
 FROM player_uids n JOIN users u ON u.id=n.user_id CROSS JOIN owner_filter o
 WHERE n.user_id<>o.owner_id AND NOT EXISTS(SELECT 1 FROM xile_player_identity_number a WHERE a.user_id=n.user_id)
 )
 INSERT INTO xile_player_identity_number(user_id,number,sequence_at_assignment,npc_floor_at_assignment,assigned_at)
 SELECT m.user_id,CASE WHEN m.public_uid<=5 THEN 1000000+m.public_uid ELSE a.floor+m.after_five END,
 m.public_uid,o.npc_floor,strftime('%Y-%m-%dT%H:%M:%fZ','now')
 FROM missing m CROSS JOIN owner_filter o CROSS JOIN already a
 WHERE 1 ON CONFLICT(user_id) DO NOTHING
