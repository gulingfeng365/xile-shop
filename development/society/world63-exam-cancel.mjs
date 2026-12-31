// Only a guard for a new cancellation. The original owner still validates
// the session, reads the active character and commits the existing receipt.
export function currentExamCancellation(exam,command,scope){
 return command?.type==='exam'&&command.op==='cancel'&&typeof scope==='string'&&
  /^[a-f0-9]{64}$/.test(scope)&&scope===command.scope&&
  Number.isSafeInteger(command.firm)&&command.firm>=0&&command.firm===exam?.firm&&
  Number.isSafeInteger(command.role)&&command.role>=0&&command.role===exam.role&&
  Number.isSafeInteger(command.ticket)&&command.ticket>0&&command.ticket===exam.question?.ticket;
}
