"""Regenerate independent float64 PyTorch fixtures for the illustrative Mamba block."""
import json
from pathlib import Path
import torch
import torch.nn.functional as F
torch.set_default_dtype(torch.float64)
sequences=[([1,-.4,-1,.3,.6,1],[1,0,1,0,0,1]),([1,-.4,-1,.3,.6,1],[0,1,0,1,1,0]),([1,.2,-.2,.3,-.3,.1,0,-1],[1,0,0,0,0,0,0,1])]
wx=torch.tensor([[1,.7],[.5,1],[-.4,.8],[.3,.4]])
wz=torch.tensor([[.4,.6],[-.2,.5],[.3,.7],[.5,-.2]])
wbc=torch.tensor([[.6,0,.4,0],[0,.5,0,-.3],[.5,0,-.2,0],[0,.4,0,.3]])
out=torch.tensor([[.6,-.3,.4,.2],[-.2,.5,.1,.7]])
a=torch.tensor([[-.5,-1],[-.75,-1.5],[-1,-2],[-.25,-.8]])
fixtures=[]
for values,marks in sequences:
 inp=torch.tensor(list(zip(values,marks)));x=inp@wx.T;z=inp@wz.T
 conv=F.conv1d(F.pad(x.T.unsqueeze(0),(1,0)),torch.tensor([.2,.8]).repeat(4,1,1),groups=4)[0].T
 u=F.silu(conv);bc=u@wbc.T;rank=u@torch.tensor([.4,.3,-.2,.1]);delta=F.softplus(rank[:,None]*torch.tensor([1,.7,1.2,.5])-1.2)
 state=torch.zeros(4,2);states=[];outputs=[]
 for t in range(len(values)):
  state=torch.exp(delta[t,:,None]*a)*state+delta[t,:,None]*bc[t,:2]*u[t,:,None]
  y=(state@bc[t,2:]+torch.tensor([.2,.1,.15,.25])*u[t])*F.silu(z[t])
  states.append(state.flatten().tolist());outputs.append((out@y).tolist())
 fixtures.append({'state':states,'output':outputs})
(Path(__file__).parent/'fixtures/mamba-reference.json').write_text(json.dumps(fixtures,indent=2)+'\n')
