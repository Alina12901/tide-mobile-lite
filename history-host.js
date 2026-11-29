// Runs in the Tavern document so saved chats use the same native state and events.
export async function removeHistory(row, context) {
    const core = await import('/script.js');
    if (core.isGenerating()) throw Error('请等回复生成结束后再删除。');
    const c = context(), file = row.file;
    if (!file || /[/\\\0]/.test(file)) throw Error('会话名称无效，未删除。');
    if (row.root) {
        const response = await fetch('/api/chats/delete', {method:'POST',headers:c.getRequestHeaders(),body:JSON.stringify({avatar_url:'',chatfile:file+'.jsonl'})});
        if (!response.ok) throw Error('删除失败，请刷新列表后重试。');
        return;
    }
    const group = row.group != null ? c.groups.find(g=>String(g.id)===String(row.group)) : null;
    const id = c.characters.findIndex(ch=>ch?.avatar===row.avatar);
    if (row.group != null ? !group?.chats.includes(file) : id<0) throw Error('这条记录已变动，请重新打开列表。');
    const active = file===c.chatId && (group ? c.groupId===group.id : c.groupId==null && String(c.characterId)===String(id));
    if (active && !await core.closeCurrentChat()) throw Error('当前聊天正在使用，请稍后再试。');
    const event = group ? c.eventTypes.GROUP_CHAT_DELETED : c.eventTypes.CHAT_DELETED;
    let deleted=false;
    const done=name=>{if(name===file)deleted=true};
    c.eventSource.on(event,done);
    const pos=group?.chats.indexOf(file);
    try {
        if (group) await (await import('/scripts/group-chats.js')).deleteGroupChatByName(group.id,file);
        else await core.deleteCharacterChatByName(String(id),file);
        if(!deleted) throw Error('未确认删除成功，请重新打开列表核对。');
    } finally {
        c.eventSource.removeListener(event,done);
        // The native group helper removes the ID before its request succeeds.
        if(group && !deleted && !group.chats.includes(file)) group.chats.splice(pos,0,file);
    }
}
