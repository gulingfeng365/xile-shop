# Isolated developer checkpoint only (R137)
The paired native tests verify the new map order and both ordinary-car
solver adapters, on the fixed actual-map resident/traffic encounter in
3ed47fb. Dynamic and static initial occupancy have no overlap; zebra yield
is unchanged; synthetic different-plane input and bus/courier controls
retain old behavior; empty pedestrians add no footprint calls. Exact prior
R137 E6 is retained; packaging must not alter it or use this snapshot as
an entire Worker. Not checked: full Chrome/Android frame profile in dense
crowds, a real paired multilayer boarding scene, or official website. Never
claim power over remote movement, formal bus or accounts from this code.
