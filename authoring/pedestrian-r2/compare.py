"""Join original browser frames without image enhancement. Report sole motion."""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image


def sheet(paths, destination, columns, crop=None):
    frames = []
    for path in paths:
        with Image.open(path) as im:
            frames.append(im.crop(crop) if crop else im.copy())
    size = frames[0].size
    assert len(frames)%columns==0 and all(im.size==size for im in frames)
    result = Image.new('RGB',(size[0]*columns,size[1]*(len(frames)//columns)))
    for i,im in enumerate(frames):
        result.paste(im,((i%columns)*size[0],(i//columns)*size[1]))
    result.save(destination,quality=95,subsampling=0,optimize=True)


def check(points, clip):
    xyz = np.array(points)
    expected = 49 if clip=='Walk' else 17
    assert xyz.shape==(expected,2,3)
    bottom = np.abs(xyz[:,:,0].min(axis=1)).max()*1000
    assert bottom<.1
    result = dict(samples=len(points),max_contact_error_mm=float(bottom))
    if clip=='Walk':
        ranges = [float(np.ptp(xyz[i*12:i*12+13,1-i%2,1])*1000) for i in range(4)]
        assert max(ranges)<.1
        result['lowest_support_vertex_z_range_mm'] = ranges
    return result


def main():
    parser = argparse.ArgumentParser()
    for key in ['before','after','output']:
        parser.add_argument(key,type=Path)
    args=parser.parse_args()
    out=args.output
    out.mkdir(parents=True,exist_ok=True)
    dirs = (args.before,args.after)
    for name in ['portrait','face','profile','front','side','back','torso','desktop','mobile']:
        sheet([p/(name+'.jpg') for p in dirs],out/(name+'.jpg'),2)
    # Nine phases per second, with a shared end/start pose on the next row.
    times = [i+offset for offset in (0,24) for i in range(0,25,3)]
    sheet([p/f'Walk-{i:02}.jpg' for p in dirs for i in times],
          out/'walk.jpg',9,(135,0,345,360))
    sheet([p/f'Idle-{i:02}.jpg' for p in dirs for i in range(0,17,4)],
          out/'idle.jpg',5,(80,0,400,360))
    samples={}
    for clip in ['Walk','Idle']:
        data=[json.loads((p/(clip+'.json')).read_text()) for p in dirs]
        assert data[0]==data[1], 'shoe motion changed'
        samples[clip]=dict(check(data[0],clip),
                           before_equals_after=True,
                           both_feet_height_z_and_index=data[0])
    (out/'contact.json').write_text(json.dumps(samples,indent=1)+'\n')


if __name__=='__main__':
    main()
