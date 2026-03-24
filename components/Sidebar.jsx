import { useState } from 'react'

function formatUpdatedAt(value) {
  if (!value) return ''

  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric'
    }).format(new Date(value))
  } catch {
    return ''
  }
}

export default function Sidebar({
  chats = [],
  activeChatId,
  onNewChat,
  onSelectChat,
  onDeleteChat
}) {
  const [menuChatId, setMenuChatId] = useState(null)

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div>
          <div className="sidebar-kicker">Chats</div>
          <h2 className="sidebar-title">Past History Chats</h2>
        </div>

        <button className="new-chat-btn" type="button" onClick={onNewChat}>
          + New chat
        </button>
      </div>

      <div className="sidebar-list">
        {chats.length === 0 ? (
          <div className="sidebar-empty">No saved chats yet.</div>
        ) : (
          chats.map((chat) => {
            const isActive = chat.id === activeChatId
            const isMenuOpen = menuChatId === chat.id

            return (
              <div key={chat.id} className={`sidebar-item ${isActive ? 'active' : ''}`}>
                <button className="sidebar-chat-btn" type="button" onClick={() => onSelectChat(chat.id)}>
                  <span className="sidebar-chat-title">{chat.title}</span>
                  <span className="sidebar-chat-date">{formatUpdatedAt(chat.updatedAt)}</span>
                </button>

                <div className="sidebar-item-actions">
                  <button
                    className="sidebar-menu-btn"
                    type="button"
                    aria-label="Chat options"
                    onClick={() => setMenuChatId(isMenuOpen ? null : chat.id)}
                  >
                    &#8942;
                  </button>

                  {isMenuOpen ? (
                    <div className="sidebar-menu">
                      <button
                        className="sidebar-menu-delete"
                        type="button"
                        onClick={() => {
                          setMenuChatId(null)
                          onDeleteChat(chat.id)
                        }}
                      >
                        Delete chat
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            )
          })
        )}
      </div>
    </aside>
  )
}
