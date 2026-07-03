import { Alert, Button } from '@cherrystudio/ui'
import { WindowFrameProvider } from '@renderer/components/chat/shell/WindowFrameContext'
import { CodeStyleProvider } from '@renderer/components/CodeStyleProvider'
import { CommandContextKeyProvider, CommandProvider } from '@renderer/components/command'
import { TITLE_BAR_HEIGHT_CLASS } from '@renderer/components/layout/titleBar'
import { ThemeProvider } from '@renderer/components/ThemeProvider'
import TopViewContainer from '@renderer/components/TopView/TopView'
import { useHasWindowControls, WindowControls } from '@renderer/components/WindowControls'
import useMacTransparentWindow from '@renderer/hooks/useMacTransparentWindow'
import useWindowFocus from '@renderer/hooks/useWindowFocus'
import { useWindowInitData } from '@renderer/hooks/useWindowInitData'
import i18n from '@renderer/i18n'
import { routeTree } from '@renderer/routeTree.gen'
import { navigationService } from '@renderer/services/NavigationService'
import { formatErrorMessage } from '@renderer/utils/error'
import { cn } from '@renderer/utils/style'
import { normalizeSettingsPath } from '@shared/data/types/settingsPath'
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { type CSSProperties, useEffect, useMemo } from 'react'

export function SettingsWindowFatalError({ error }: { error: unknown }) {
  return (
    <div className="flex h-screen w-screen items-center justify-center bg-background p-4 text-foreground">
      <Alert
        type="error"
        showIcon
        message={i18n.t('error.boundary.default.message')}
        description={formatErrorMessage(error)}
        action={
          <Button size="sm" onClick={() => void window.api.reload()}>
            {i18n.t('error.boundary.default.reload')}
          </Button>
        }
        className="max-w-xl"
      />
    </div>
  )
}

function SettingsWindowRouter({ initialPath }: { initialPath: string }) {
  const router = useMemo(() => {
    const history = createMemoryHistory({ initialEntries: [normalizeSettingsPath(initialPath)] })
    return createRouter({ routeTree, history })
  }, [initialPath])
  const targetPath = useWindowInitData<string>()

  useEffect(() => {
    navigationService.setNavigate(router.navigate)
  }, [router])

  useEffect(() => {
    if (!targetPath) return
    void router.navigate({ to: normalizeSettingsPath(targetPath) })
  }, [router, targetPath])

  return <RouterProvider router={router} />
}

const settingsWindowFormControlTextClassName = [
  '[&_[data-slot=input].text-base]:text-sm',
  '[&_[data-slot=input-group-control].text-base]:text-sm',
  '[&_[data-slot=textarea-input].text-lg]:text-sm'
].join(' ')

// These selectors must also reach portals (Dialog/Popover/Drawer) rendered
// outside the settings shell div, so we apply them to document.body.
function useSettingsWindowFormControlText() {
  useEffect(() => {
    const classes = settingsWindowFormControlTextClassName.split(' ')
    document.body.classList.add(...classes)
    return () => {
      document.body.classList.remove(...classes)
    }
  }, [])
}

function SettingsApp({ initialPath }: { initialPath: string }): React.ReactElement {
  const isMacTransparentWindow = useMacTransparentWindow()
  const isWindowFocused = useWindowFocus()
  // Win/Linux settings windows are frameless: draw the min/max/close controls ourselves and
  // publish their width so the page title bar can reserve the corner (same contract as
  // SubWindowAppShell). macOS keeps native traffic lights, so the var stays 0.
  const hasWindowControls = useHasWindowControls()
  const shellStyle = {
    '--navbar-height': '0px',
    '--settings-width': '200px',
    '--window-controls-width': hasWindowControls ? '138px' : '0px'
  } as CSSProperties

  // Apply form control text size overrides to body so portals (Dialog/Popover/Drawer)
  // rendered outside the settings shell div also get the correct text size.
  useSettingsWindowFormControlText()

  return (
    <ThemeProvider>
      <CodeStyleProvider>
        <CommandContextKeyProvider>
          <CommandProvider>
            <TopViewContainer>
              <div
                className={cn(
                  // `relative` anchors the Win/Linux window-controls overlay below.
                  'relative flex h-screen w-screen overflow-hidden text-foreground transition-colors duration-200',
                  settingsWindowFormControlTextClassName,
                  // Glass only while the window is key — see AppShell.
                  isMacTransparentWindow && isWindowFocused ? 'bg-sidebar-translucent' : 'bg-sidebar'
                )}
                style={shellStyle}>
                <WindowFrameProvider
                  value={{
                    mode: 'window',
                    chrome: {
                      titleLeading: (
                        <span className="min-w-0 flex-1 truncate font-medium text-[13px] text-foreground/80">
                          {i18n.t('settings.title')}
                        </span>
                      )
                    }
                  }}>
                  <SettingsWindowRouter initialPath={initialPath} />
                </WindowFrameProvider>
                {hasWindowControls && (
                  <div
                    className={cn(
                      'absolute top-0 right-0 z-[9999] flex [-webkit-app-region:no-drag]',
                      TITLE_BAR_HEIGHT_CLASS
                    )}>
                    <WindowControls />
                  </div>
                )}
              </div>
            </TopViewContainer>
          </CommandProvider>
        </CommandContextKeyProvider>
      </CodeStyleProvider>
    </ThemeProvider>
  )
}

export default SettingsApp
