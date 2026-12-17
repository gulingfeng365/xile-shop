#!/usr/bin/env python3
"""Splice only the new rational-read branch into the verified existing Worker."""
import argparse
import hashlib
from pathlib import Path
import sys

expected = "d9679d66106cfe7c217fcf10c4963d3b6d4b025fecbbbb41c3194a319871e6cc"
parser=argparse.ArgumentParser()
parser.add_argument("source",type=Path)
args=parser.parse_args()
original=args.source.read_bytes()
if hashlib.sha256(original).hexdigest()!=expected:
    raise SystemExit("Unexpected active Worker source bytes; inspect before staging")
source=original.decode()
spot=" try{\n  for(let n=0;n<3;n++){\n   const s=await env.WORLD.prepare('SELECT * FROM xile_world_now').first();"
if source.count(spot)!=1:
    raise SystemExit("Expected a unique public clock GET body")
reader=(Path(__file__).parent/"read-world-clock-r3.mjs").read_text().replace("export async function", "async function")
splice=""" try{
  const activeRatio=await readWorldClockR3(env.WORLD,{activeOnly:true});
  if(activeRatio)
   return Response.json(attachWorldCalendar(activeRatio,readGameCalendarConfig(env.GAME_CALENDAR_ERA)),{headers});
  for(let n=0;n<3;n++){
   const s=await env.WORLD.prepare('SELECT * FROM xile_world_now').first();"""
sys.stdout.write(source.replace(spot,splice)+"\n"+reader)
