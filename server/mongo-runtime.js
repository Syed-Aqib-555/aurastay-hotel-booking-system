import { StringDecoder } from 'node:string_decoder';
import { MongoInstance } from 'mongodb-memory-server';

// mongodb-memory-server 10.x treats each stdout chunk as a complete log line.
// Windows can coalesce several JSON records, or split one record across chunks.
// Frame complete lines before invoking its documented stream handlers so real
// database errors keep their original meaning instead of throwing JSON.parse.
const installed=Symbol.for('aurastay.mongoLogFraming');
if(!MongoInstance.prototype[installed]){
  const states=new WeakMap();
  const handlers={stdout:MongoInstance.prototype.stdoutHandler,stderr:MongoInstance.prototype.stderrHandler};
  function state(instance,channel){
    let streams=states.get(instance);if(!streams){streams={};states.set(instance,streams);}
    return streams[channel] ||= {decoder:new StringDecoder('utf8'),pending:''};
  }
  function deliver(instance,channel,line){
    if(line.trim())handlers[channel].call(instance,line);
  }
  for(const channel of ['stdout','stderr']){
    MongoInstance.prototype[`${channel}Handler`]=function(chunk){
      const stream=state(this,channel);
      stream.pending+=typeof chunk==='string' ? chunk : stream.decoder.write(chunk);
      let newline;
      while((newline=stream.pending.indexOf('\n'))!==-1){
        const line=stream.pending.slice(0,newline).replace(/\r$/,'');
        stream.pending=stream.pending.slice(newline+1);deliver(this,channel,line);
      }
    };
  }
  const close=MongoInstance.prototype.closeHandler;
  MongoInstance.prototype.closeHandler=function(code,signal){
    for(const [channel,stream] of Object.entries(states.get(this) || {})){
      const tail=stream.pending+stream.decoder.end();stream.pending='';deliver(this,channel,tail);
    }
    states.delete(this);return close.call(this,code,signal);
  };
  Object.defineProperty(MongoInstance.prototype,installed,{value:true});
}
export { MongoMemoryReplSet } from 'mongodb-memory-server';
