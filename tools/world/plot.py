"""Produce a review sheet only. Never loaded in the walking map."""
from geography import *
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from matplotlib.collections import LineCollection
from matplotlib import patheffects as fx
from shapely.geometry import shape
import sys

def sheet(out):
    font=fm.FontProperties(fname=__import__('subprocess').check_output(['fc-match','-f','%{file}','Noto Sans CJK SC'],text=True))
    ink='#183f42'
    bg='#faf6e9'
    fig=plt.figure(figsize=(14,11),facecolor=bg)
    ax=fig.add_axes([.035,.055,.7,.867])
    def text(x,y,label,size,colour=ink,**extra):
        return ax.text(x,y,label,fontsize=size,fontproperties=font,color=colour,**extra)
    def label(x,y,value,size,c=ink):
        fig.text(x,y,value,fontsize=size,color=c,fontproperties=font)
    ax.set_aspect('equal');ax.set_xlim(-8,740);ax.set_ylim(697,-10)
    ax.set_facecolor('#d5e8ea')
    def outline(points,color,width=1):
        ax.plot(*np.transpose(points),color=color,linewidth=width)
    land=shape(load('national-boundary.geojson')['features'][0]['geometry'])
    for poly in land.geoms:ax.fill(*poly.exterior.xy,'#e1e3bd')
    cells=load('terrain.json')
    colors=['#c9d4a9','#99bc97','#72a68c','#89a697','#9c9983','#ac8762','#d8ba8e','#fff5dd']
    def hue(p):
        if p['rainMm']<370:return '#eacf94'
        if p['landform']=='内陆水域':return '#78bdcd'
        return colors[np.searchsorted([130,260,450,750,1150,1900,2800],p['elevationM'])]
    ax.scatter([p['x'] for p in cells],[p['y'] for p in cells],marker='s',s=17,c=[hue(p) for p in cells],linewidths=0)
    for q in load('administrative-boundaries.geojson')['features']:
        tier=q['properties']['tier']
        if tier=='district':continue
        for part in g.get_parts(shape(q['geometry'])):
            outline(part.exterior.coords,'#444f42' if tier=='state' else '#858d74',1.05 if tier=='state' else .34)
    for part in land.geoms:outline(part.exterior.coords,ink,1.4)
    hydro=load('hydrology.json')
    for river in hydro['rivers']:outline([p[:2] for p in river['path']],'#368bac',1.65 if river['downstream']=='sea' else .7)
    for _,x,y,a,b,_ in hydro['lakes']:ax.add_patch(plt.matplotlib.patches.Ellipse((x,y),a*2,b*2,color='#489ab3'))
    paths=load('transport-network.json')['routes']
    for mode,c,w in [('市际公路','#f8f0cb',.6),('普通客运铁路','#856751',.8),('高速铁路','#b64327',1.5)]:
        ax.add_collection(LineCollection([q['path'] for q in paths if q['mode']==mode],colors=c,linewidths=w))
    regions=load('regions.json')
    for q in regions:
        if q['tier']!='city':continue
        x,y=q['center'];capital=q['capital']
        ax.scatter([x],[y],s=10+q['population']/24000,color='#b4442d' if capital else ink,edgecolors=bg,linewidths=1,zorder=4)
        artist=text(x,y-9,q['name'],10 if capital else 7.7,ha='center',zorder=5)
        artist.set_path_effects([fx.withStroke(linewidth=2.3,foreground=bg)])
    outline([(24,650),(124,650)],ink,2)
    text(24,642,'100 km',9)
    ax.set_xticks([]);ax.set_yticks([])
    for edge in ax.spines.values():edge.set_visible(False)
    label(.04,.95,'喜乐全国地理规划    /    城镇、地形与铁路',22)
    label(.76,.95,'XL-GEO-1.0-rc1     审核图',12)
    label(.76,.86,'350,000 km²',24)
    label(.76,.83,'2,500 万人    ·    71.43 人 / km²',12)
    label(.76,.78,'12 州     63 市     296 区',14)
    label(.76,.74,'州                 行政市      人口（万）',11,'#577165')
    for j,q in enumerate(v for v in regions if v['tier']=='state'):
        y=.704-j*.032
        label(.76,y,q['name'],11)
        label(.845,y,str(sum(t['parentId']==q['id'] for t in regions)),11)
        label(.91,y,str(q['population']//10000),11)
    label(.76,.287,'州府与行政市中心',13)
    label(.76,.253,'红点为州府，深色点为其他市。',10)
    label(.76,.228,'圆点大小按行政市人口缩放。',10)
    for j,(v,c) in enumerate([('高速铁路','#b64327'),('普通客运铁路','#856751'),('河流及湖泊','#368bac')]):
        label(.76,.18-.032*j,'━━    '+v,11,c)
    label(.04,.025,'北向上    /    本地平面公里坐标    /    详细州界、聚居点和线路为候选布局，尚未切换运行地图。',10)
    fig.savefig(out,dpi=165)
if __name__=='__main__':sheet(sys.argv[1])
