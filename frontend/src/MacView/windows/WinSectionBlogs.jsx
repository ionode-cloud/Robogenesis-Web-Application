import OsWindow from '../OsWindow.jsx';
import BlogsPage from '../../pages/BlogsPage.jsx';

export default function WinSectionBlogs({
  isOpen,
  isMinimized,
  isFocused,
  zIndex,
  onClose,
  onMin,
  onFocus,
  onOpenWin,
  onCloseOs,
}) {
  return (
    <OsWindow
      id="win-section-blogs"
      title="📰 Robogenesis Engineering, Robotics & AI Blogs"
      isOpen={isOpen}
      isMinimized={isMinimized}
      isFocused={isFocused}
      zIndex={zIndex}
      initialWidth={1120}
      initialHeight={740}
      initialTop={52}
      initialLeft={100}
      onClose={onClose}
      onMin={onMin}
      onFocus={onFocus}
      bodyStyle={{
        padding: 0,
        background: '#ffffff',
        color: '#0a0e1a',
        overflowY: 'auto',
      }}
    >
      <div className="os-page-embed blogs-os-page-embed">
        <BlogsPage
          onNavigate={(page, state) => {
            if (onOpenWin) {
              onOpenWin('win-section-' + page);
            }
          }}
          onOpenOs={null}
        />
      </div>
    </OsWindow>
  );
}

