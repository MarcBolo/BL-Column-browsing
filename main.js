const { Plugin, MarkdownView, Notice, MarkdownRenderer, TFile, PluginSettingTab, Setting, WorkspaceLeaf, ItemView } = require('obsidian');

class VideoLearningPlugin extends Plugin {
    viewStates = new Map();
    activeFile = null;
    embeddedEditorLeaf = null;
    embeddedEditorView = null;
    initTimer = null;
    _disposed = false;

    settings = {
        enableByDefault: false,
        videoAutoPlay: false,
        videoLoop: false,
        videoControls: false,
        videoVolume: 0.8,
        extractVideoFromContent: true,
        extractImagesFromContent: true,
        videoExtensions: 'mp4,webm,ogv,mov,avi,wmv,flv,mkv,m4v',
        imageExtensions: 'jpg,jpeg,png,gif,bmp,webp,svg',
        supportOnlineVideo: true,
        onlineVideoDomains: 'youtube.com,youtu.be,vimeo.com,bilibili.com,player.bilibili.com,dailymotion.com,twitch.tv',
        customVideoControls: true,
        playbackSpeed: 1.0,
        keyboardShortcuts: true,
        screenshotEnabled: true,
        pictureInPicture: true,
        screenshotFolder: '视频截图',
        showVideoStats: false,
        frameStep: 1/30,
        screenshotThumbnailQuality: 0.3,
        screenshotAutoInsert: true,
        // 新增：编辑功能设置
        editorMode: 'preview', // 'preview', 'edit'
        autoSaveInterval: 3000, // 自动保存间隔（毫秒）
        syncScroll: false, // 同步滚动
        editorTheme: 'obsidian', // 编辑器主题
        enableSpellCheck: true, // 启用拼写检查
        enableAutoComplete: true, // 启用自动完成
        magazineAccent: 'sepia' // 期刊主题色: 'sepia' 棕褐 / 'navy' 墨蓝 / 'wine' 酒红 / 'inherit' 跟随主题
    };

    // ======================== 新增的诊断方法 ========================
    diagnoseEditorIssue(state) {
        console.log('=== 编辑器问题诊断 ===');
        
        if (!state) {
            console.error('状态对象不存在');
            return;
        }
        
        if (!state.domRefs) {
            console.error('domRefs不存在');
            return;
        }
        
        console.log('编辑器模式:', state.editorMode);
        console.log('当前文件:', state.currentFile);
        
        // 检查文档列
        if (state.domRefs.documentColumn) {
            console.log('文档列容器存在:', !!state.domRefs.documentColumn);
            console.log('文档列类名:', state.domRefs.documentColumn.className);
            console.log('文档列计算样式:', {
                display: window.getComputedStyle(state.domRefs.documentColumn).display,
                visibility: window.getComputedStyle(state.domRefs.documentColumn).visibility,
                opacity: window.getComputedStyle(state.domRefs.documentColumn).opacity,
                width: window.getComputedStyle(state.domRefs.documentColumn).width,
                height: window.getComputedStyle(state.domRefs.documentColumn).height
            });
        }
        
        // 检查编辑器容器
        if (state.domRefs.editorContainer) {
            console.log('编辑器容器存在:', !!state.domRefs.editorContainer);
            console.log('编辑器容器类名:', state.domRefs.editorContainer.className);
            console.log('编辑器容器计算样式:', {
                display: window.getComputedStyle(state.domRefs.editorContainer).display,
                visibility: window.getComputedStyle(state.domRefs.editorContainer).visibility,
                opacity: window.getComputedStyle(state.domRefs.editorContainer).opacity,
                width: window.getComputedStyle(state.domRefs.editorContainer).width,
                height: window.getComputedStyle(state.domRefs.editorContainer).height
            });
        }
        
        // 检查编辑器内容区域
        const editorContent = state.domRefs.editorContent;
        if (editorContent) {
            console.log('编辑器内容区域存在:', !!editorContent);
            console.log('编辑器内容区域计算样式:', {
                display: window.getComputedStyle(editorContent).display,
                width: window.getComputedStyle(editorContent).width,
                height: window.getComputedStyle(editorContent).height
            });
            
            // 检查textarea
            const textarea = editorContent.querySelector('textarea');
            console.log('Textarea存在:', !!textarea);
            if (textarea) {
                console.log('Textarea计算样式:', {
                    display: window.getComputedStyle(textarea).display,
                    width: window.getComputedStyle(textarea).width,
                    height: window.getComputedStyle(textarea).height
                });
                console.log('Textarea值长度:', textarea.value.length);
            }
        }
        
        // 检查文档内容区域
        if (state.domRefs.documentContent) {
            console.log('文档内容容器存在:', !!state.domRefs.documentContent);
            console.log('文档内容容器计算样式:', {
                display: window.getComputedStyle(state.domRefs.documentContent).display,
                visibility: window.getComputedStyle(state.domRefs.documentContent).visibility,
                opacity: window.getComputedStyle(state.domRefs.documentContent).opacity
            });
        }
        
        console.log('编辑器内容长度:', state.editorContent?.length || 0);
        console.log('文档内容长度:', state.documentContent?.length || 0);
        console.log('=== 诊断结束 ===');
    }

    async onload() {
        console.log('加载视频学习插件');
        this._disposed = false;
        
        try {
            await this.loadSettings();
        } catch (error) {
            console.warn('初始化设置时出错，使用默认设置:', error);
        }
        
        const initialize = () => {
            if (this._disposed) return;
            
            try {
                this.registerCommands();
                this.createToolbarButton();
                this.addSettingTab(new VideoLearningSettingTab(this.app, this));
                
                this.registerEvent(
                    this.app.workspace.on('active-leaf-change', this.onActiveLeafChange.bind(this))
                );
                
                this.registerEvent(
                    this.app.workspace.on('file-open', this.onFileOpen.bind(this))
                );
                
                this.registerEvent(
                    this.app.workspace.on('layout-change', this.onLayoutChange.bind(this))
                );
                
                this.registerEvent(
                    this.app.workspace.on('file-menu', this.onFileMenu.bind(this))
                );
                
                this.preventObsidianDefaultLinkHandling();
            } catch (error) {
                console.error('视频学习插件初始化失败:', error);
                new Notice('视频学习插件初始化失败: ' + (error && error.message ? error.message : error));
            }
        };
        
        if (this.app.workspace.onLayoutReady) {
            this.app.workspace.onLayoutReady(initialize);
        } else {
            this.initTimer = setTimeout(initialize, 200);
        }
    }

    onFileMenu(menu, file) {
        if (file.extension === 'md') {
            menu.addItem((item) => {
                item.setTitle('在视频学习模式中打开')
                    .setIcon('video')
                    .onClick(async () => {
                        await this.openFileInVideoLearning(file);
                    });
            });
        }
    }

    async openFileInVideoLearning(file) {
        const leaf = this.app.workspace.getLeaf(false);
        await leaf.openFile(file);
        
        setTimeout(async () => {
            const activeView = this.app.workspace.getActiveViewOfType(MarkdownView);
            if (activeView && activeView.file === file) {
                const state = this.getCurrentViewState();
                if (state && !state.isActive) {
                    state.manualActivation = true;
                    await this.showVideoLearningView(activeView, state);
                }
            }
        }, 300);
    }

    async loadSettings() {
        try {
            const loadedData = await this.safeLoadData();
            if (loadedData) {
                this.settings = this.deepMerge(this.settings, loadedData);
            }
        } catch (error) {
            console.warn('加载设置时出错，使用默认设置:', error);
        }
    }

    async saveSettings() {
        try {
            await this.safeSaveData(this.settings);
        } catch (error) {
            console.error('保存设置失败:', error);
        }
    }

    async safeLoadData() {
        try {
            return await this.loadData();
        } catch (error) {
            if (error.message && (error.message.includes('already exists') || 
                error.message.includes('File already exists'))) {
                await new Promise(resolve => setTimeout(resolve, 50));
                try {
                    return await this.loadData();
                } catch (retryError) {
                    return null;
                }
            }
            return null;
        }
    }

    async safeSaveData(data) {
        try {
            await this.saveData(data);
        } catch (error) {
            if (error.message && (error.message.includes('already exists') || 
                error.message.includes('File already exists'))) {
                try {
                    await this.saveData(null);
                    await new Promise(resolve => setTimeout(resolve, 50));
                    await this.saveData(data);
                } catch (cleanError) {
                    console.warn('无法保存设置:', cleanError);
                }
            } else {
                console.warn('保存设置时出错:', error);
            }
        }
    }

    deepMerge(target, source) {
        const result = Object.assign({}, target);
        
        for (const key in source) {
            if (source.hasOwnProperty(key)) {
                if (typeof source[key] === 'object' && source[key] !== null && 
                    typeof result[key] === 'object' && result[key] !== null) {
                    result[key] = this.deepMerge(result[key], source[key]);
                } else {
                    result[key] = source[key];
                }
            }
        }
        
        return result;
    }

    preventObsidianDefaultLinkHandling() {
        this.originalOnClick = window.onclick;
        
        const customClickHandler = (e) => {
            const target = e.target;
            
            // 检查是否点击了iframe内部，如果是则跳过处理
            if (target.tagName === 'IFRAME' || target.closest('iframe')) {
                // 阻止事件冒泡，防止Obsidian默认处理
                e.stopPropagation();
                return false;
            }
            
            const link = target.closest('a');
            
            if (link) {
                const href = link.getAttribute('href') || link.getAttribute('data-href');
                
                if (link.getAttribute('data-handled') === 'true') {
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();
                    return false;
                }
                
                if (href && this.isSpecialLink(href)) {
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();
                    
                    link.setAttribute('data-handled', 'true');
                    
                    setTimeout(() => {
                        this.handleLinkClickOptimized(link, e);
                    }, 10);
                    
                    return false;
                }
            }
            
            if (this.originalOnClick) {
                return this.originalOnClick.apply(window, [e]);
            }
        };
        
        window.onclick = customClickHandler;
    }

    getCurrentViewState() {
        const activeView = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!activeView || !activeView.file) return null;
        
        const filePath = activeView.file.path;
        if (!this.viewStates.has(filePath)) {
            this.viewStates.set(filePath, this.createDefaultViewState(filePath));
        }
        
        return this.viewStates.get(filePath);
    }
    
    createDefaultViewState(filePath) {
        return {
            isActive: false,
            currentFile: filePath,
            videoElement: null,
            videoSrc: null,
            mediaContent: [],
            documentContent: '',
            screenshots: [],  // 新增：存储当前视频的截图信息
            screenshotGallery: null, // 新增：截图展示区DOM引用
            screenshotThumbnails: new Map(), // 新增：缩略图缓存
            editorMode: 'preview', // 新增：编辑模式状态
            // 新增：循环播放范围相关
            isRangeLoop: false, // 是否启用范围循环
            loopStart: 0, // 循环开始时间（秒）
            loopEnd: 0, // 循环结束时间（秒）
            domRefs: {
                container: null,
                mediaColumn: null,
                documentColumn: null,
                mediaContainer: null,
                documentContent: null,
                mediaControls: null,
                pageInfo: null,
                screenshotGallery: null, // 新增：截图展示区引用
                originalContentEl: null, // 新增：原始编辑器内容引用
                rangeLoopMarkers: null, // 新增：范围循环标记DOM引用
                mediaAnchors: null, // 新增：媒体锚点集合（预览模式滚动联动）
                scrollTarget: null, // 新增：滚动联动监听目标
                scrollHandler: null // 新增：滚动联动监听器
            },
            originalState: null,
            manualActivation: false,
            currentMediaIndex: 0,
            customControls: null,
            videoStats: null,
            originalEditor: null, // 新增：原始编辑器引用
            originalView: null, // 新增：原始视图引用
            // 新增：双击切换模式相关
            lastDoubleClickTime: 0,
            doubleClickThreshold: 300, // 双击间隔阈值（毫秒）
            doubleClickHandler: null, // 新增：双击事件处理器
            // 新增：右栏滚动联动相关
            lastScrollTop: null, // 最近一次滚动位置（用于判断滚动方向）
            scrollDirection: 'down' // 当前滚动方向：down / up
        };
    }

    async onActiveLeafChange(leaf) {
        for (const [filePath, state] of this.viewStates) {
            if (state.isActive && state.videoElement) {
                state.videoElement.pause();
            }
        }

        const activeView = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!activeView) {
            this.activeFile = null;
            return;
        }
        
        const file = activeView.file;
        if (!file) {
            this.activeFile = null;
            return;
        }
        
        const newFilePath = file.path;
        
        if (this.activeFile === newFilePath) {
            return;
        }
        
        if (this.activeFile) {
            const oldState = this.viewStates.get(this.activeFile);
            if (oldState && oldState.domRefs.container) {
                oldState.domRefs.container.style.display = 'none';
            }
        }
        
        this.activeFile = newFilePath;
        
        const state = this.viewStates.get(newFilePath);
        if (state && state.isActive && state.domRefs.container) {
            const container = activeView.containerEl.querySelector('.video-learning-container');
            if (container && container !== state.domRefs.container) {
                container.remove();
            }
            
            // 确保插件容器正确添加到当前视图
            if (state.domRefs.container.parentElement !== activeView.containerEl) {
                activeView.containerEl.appendChild(state.domRefs.container);
            }
            
            state.domRefs.container.style.display = 'flex';
            
            // 恢复编辑模式（实时阅览）
            if (state.editorMode === 'edit') {
                activeView.setMode(MarkdownView.MODE_PREVIEW);
            }
        }
    }
    
    async onFileOpen(file) {
        if (!file || file.extension !== 'md') return;
        
        // 确保视图状态正确初始化
        const activeView = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (activeView && activeView.file === file) {
            // 获取或创建视图状态
            const state = this.getCurrentViewState();
            
            // 只有在enableByDefault为true且视图未激活时才自动显示
            if (this.settings.enableByDefault && state && !state.isActive) {
                setTimeout(async () => {
                    // 重新检查activeView是否仍然是当前文件，防止竞争条件
                    const currentActiveView = this.app.workspace.getActiveViewOfType(MarkdownView);
                    if (currentActiveView && currentActiveView.file === file) {
                        await this.showVideoLearningView(currentActiveView, state);
                    }
                }, 200);
            }
        }
    }
    
    onLayoutChange() {
        const existingFiles = new Set();
        this.app.workspace.getLeavesOfType('markdown').forEach(leaf => {
            const view = leaf.view;
            if (view && view.file) {
                existingFiles.add(view.file.path);
            }
        });
        
        const toRemove = [];
        for (const [filePath, state] of this.viewStates) {
            if (!existingFiles.has(filePath)) {
                toRemove.push(filePath);
            }
        }
        
        toRemove.forEach(filePath => {
            const state = this.viewStates.get(filePath);
            if (state) {
                this.cleanupView(state);
            }
            this.viewStates.delete(filePath);
            
            if (this.activeFile === filePath) {
                this.activeFile = null;
            }
        });
    }

    registerCommands() {
        this.addCommand({
            id: 'toggle-video-learning',
            name: '切换视频学习模式',
            callback: () => this.toggleVideoLearningView()
        });
        
        this.addCommand({
            id: 'play-pause-video',
            name: '播放/暂停视频',
            callback: () => this.toggleVideoPlayback()
        });
        
        this.addCommand({
            id: 'extract-media-from-doc',
            name: '从文档中提取媒体',
            callback: () => this.extractMediaFromCurrentDocument()
        });
        
        this.addCommand({
            id: 'increase-playback-speed',
            name: '增加播放速度',
            callback: () => this.adjustPlaybackSpeed(0.25)
        });
        
        this.addCommand({
            id: 'decrease-playback-speed',
            name: '降低播放速度',
            callback: () => this.adjustPlaybackSpeed(-0.25)
        });
        
        this.addCommand({
            id: 'toggle-picture-in-picture',
            name: '切换画中画模式',
            callback: () => this.togglePictureInPicture()
        });
        
        this.addCommand({
            id: 'take-screenshot',
            name: '截取视频截图',
            callback: () => this.takeVideoScreenshot()
        });
        
        this.addCommand({
            id: 'toggle-loop',
            name: '切换循环播放',
            callback: () => this.toggleLoop()
        });
        
        this.addCommand({
            id: 'jump-forward-frame',
            name: '前进一帧',
            callback: () => this.jumpForward(this.settings.frameStep)
        });
        
        this.addCommand({
            id: 'jump-backward-frame',
            name: '后退一帧',
            callback: () => this.jumpBackward(this.settings.frameStep)
        });
        
        this.addCommand({
            id: 'jump-forward-5s',
            name: '前进5秒',
            callback: () => this.jumpForward(5)
        });
        
        this.addCommand({
            id: 'jump-backward-5s',
            name: '后退5秒',
            callback: () => this.jumpBackward(5)
        });
        
        this.addCommand({
            id: 'mute-toggle',
            name: '切换静音',
            callback: () => this.toggleMute()
        });
        
        this.addCommand({
            id: 'volume-up',
            name: '音量增加',
            callback: () => this.adjustVolume(0.1)
        });
        
        this.addCommand({
            id: 'volume-down',
            name: '音量减少',
            callback: () => this.adjustVolume(-0.1)
        });
        
        this.addCommand({
            id: 'toggle-fullscreen',
            name: '切换全屏',
            callback: () => this.toggleFullscreen()
        });
        
        // 新增：截图展示区域相关命令
        this.addCommand({
            id: 'clear-screenshots',
            name: '清空截图展示区',
            callback: () => this.clearScreenshotGallery()
        });
        
        this.addCommand({
            id: 'open-screenshot-folder',
            name: '打开截图文件夹',
            callback: () => this.openScreenshotFolder()
        });
        
        // 新增：编辑器相关命令
        this.addCommand({
            id: 'toggle-edit-mode',
            name: '切换编辑模式',
            callback: () => this.toggleEditorMode()
        });
        
        this.addCommand({
            id: 'save-document',
            name: '保存文档',
            callback: () => this.saveCurrentDocument()
        });
        
        this.addCommand({
            id: 'undo-edit',
            name: '撤销',
            callback: () => this.undoEdit()
        });
        
        this.addCommand({
            id: 'redo-edit',
            name: '重做',
            callback: () => this.redoEdit()
        });
        
        this.addCommand({
            id: 'toggle-bold',
            name: '切换粗体',
            callback: () => this.formatText('bold')
        });
        
        this.addCommand({
            id: 'toggle-italic',
            name: '切换斜体',
            callback: () => this.formatText('italic')
        });
        
        this.addCommand({
            id: 'insert-link',
            name: '插入链接',
            callback: () => this.formatText('link')
        });
        
        this.addCommand({
            id: 'insert-image',
            name: '插入图片',
            callback: () => this.formatText('image')
        });
        
        this.addCommand({
            id: 'toggle-checklist',
            name: '切换待办事项',
            callback: () => this.formatText('checklist')
        });
        
        this.addCommand({
            id: 'insert-code',
            name: '插入代码',
            callback: () => this.formatText('code')
        });
        
        this.addCommand({
            id: 'insert-quote',
            name: '插入引用',
            callback: () => this.formatText('quote')
        });
        
        // 新增：调试命令
        this.addCommand({
            id: 'debug-editor-issue',
            name: '调试编辑器问题',
            callback: () => {
                const state = this.getCurrentViewState();
                if (state && state.isActive) {
                    this.diagnoseEditorIssue(state);
                    new Notice('诊断信息已输出到控制台');
                } else {
                    new Notice('请在视频学习模式中运行诊断');
                }
            }
        });
        
        this.addCommand({
            id: 'refresh-editor',
            name: '刷新编辑器',
            callback: () => {
                const state = this.getCurrentViewState();
                if (state && state.isActive) {
                    if (state.editorMode === 'edit') {
                        this.diagnoseEditorIssue(state);
                        this.refreshEditor(state);
                        new Notice('编辑器已刷新');
                    }
                }
            }
        });
    }

    createToolbarButton() {
        this.addRibbonIcon('video', '视频学习模式', () => {
            this.toggleVideoLearningView();
        });
    }

    async toggleVideoLearningView() {
        const activeView = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!activeView) {
            new Notice('请在编辑器中打开文档');
            return;
        }

        const state = this.getCurrentViewState();
        if (!state) return;
        
        if (state.isActive) {
            await this.hideVideoLearningView(activeView, state);
        } else {
            state.manualActivation = true;
            await this.showVideoLearningView(activeView, state);
        }
    }

    async extractMediaFromCurrentDocument() {
        const activeView = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!activeView) {
            new Notice('请在编辑器中打开文档');
            return;
        }

        const state = this.getCurrentViewState();
        if (!state) return;
        
        const markdownContent = activeView.getViewData();
        const { mediaContent, documentContent } = this.extractMediaFromMarkdown(markdownContent, state.currentFile);
        
        if (mediaContent.length > 0) {
            state.mediaContent = mediaContent;
            state.documentContent = documentContent;
            
            const mediaTypes = {};
            mediaContent.forEach(media => {
                mediaTypes[media.type] = (mediaTypes[media.type] || 0) + 1;
            });
            
            let typeSummary = [];
            if (mediaTypes.video) typeSummary.push(`${mediaTypes.video}个视频`);
            if (mediaTypes.image) typeSummary.push(`${mediaTypes.image}张图片`);
            
            new Notice(`已提取${typeSummary.join('和')}`);
            
            if (state.isActive && state.domRefs.container) {
                // 防止媒体数量减少导致索引越界
                if (state.currentMediaIndex >= mediaContent.length) {
                    state.currentMediaIndex = Math.max(0, mediaContent.length - 1);
                }
                this.loadMediaContent(state);
                if (state.editorMode === 'preview' && state.domRefs.documentContent) {
                    // 刷新右栏预览（媒体行替换为不可见锚点 + 重新绑定滚动联动）
                    this.renderPreviewContent(state);
                } else if (state.editorMode === 'edit') {
                    // 重新绑定实时预览模式的滚动联动
                    this.setupLivePreviewScrollSync(state);
                }
            }
        } else {
            new Notice('未找到媒体内容');
        }
    }

    async showVideoLearningView(activeView, state) {
        try {
            if (!state) {
                state = this.getCurrentViewState();
            }
            
            if (!state) {
                new Notice('无法获取视图状态');
                return;
            }
            
            const file = activeView.file;
            if (!file) {
                new Notice('无法获取文件信息');
                return;
            }

            // 确保当前视图是活跃的，防止在切换标签页时影响其他视图
            const currentActiveView = this.app.workspace.getActiveViewOfType(MarkdownView);
            if (currentActiveView !== activeView) {
                console.log('视图已切换，取消显示视频学习视图');
                return;
            }

            this.cleanupView(state);
            
            state.isActive = true;
            state.currentFile = file.path;

            let markdownContent;
            try {
                // 优先使用getViewData获取编辑器内容
                markdownContent = activeView.getViewData();
                
                // 如果getViewData返回空，尝试从文件系统读取
                if (!markdownContent) {
                    markdownContent = await this.app.vault.read(file);
                }
            } catch (error) {
                console.error('获取文档内容失败:', error);
                new Notice('获取文档内容失败: ' + error.message);
                this.cleanupView(state);
                return;
            }
            
            if (!markdownContent) {
                new Notice('文档内容为空');
                this.cleanupView(state);
                return;
            }

            const { mediaContent, documentContent } = this.extractMediaFromMarkdown(markdownContent, state.currentFile);
            state.mediaContent = mediaContent;
        
            // 确保state.documentContent只包含文档的其余部分，而不包含媒体行
            let finalDocumentContent = '';
            if (documentContent.trim() !== '') {
                finalDocumentContent = documentContent;
            } else {
                // 如果documentContent为空，使用removeMediaLinesFromMarkdown函数移除媒体行
                finalDocumentContent = this.removeMediaLinesFromMarkdown(markdownContent, mediaContent);
            }
        
            // 确保finalDocumentContent不为空
            if (finalDocumentContent.trim() === '' && mediaContent.length > 0) {
                // 如果移除媒体行后内容为空，使用空字符串作为文档内容
                finalDocumentContent = '';
            }
        
            state.documentContent = finalDocumentContent;
            console.log('state.documentContent长度:', state.documentContent.length);
            console.log('state.documentContent前50字符:', state.documentContent.substring(0, 50) + '...');

            this.saveOriginalState(activeView, state);
            this.createVideoLearningSystem(activeView, state);
            
            if (this.settings.enableByDefault && !state.manualActivation) {
                new Notice('已通过默认模式打开视频学习');
            } else {
                if (mediaContent.length > 0) {
                    const videoCount = mediaContent.filter(m => m.type === 'video').length;
                    const imageCount = mediaContent.filter(m => m.type === 'image').length;
                    
                    if (videoCount > 0 && imageCount > 0) {
                        new Notice(`已找到${videoCount}个视频和${imageCount}张图片`);
                    } else if (videoCount > 0) {
                        new Notice(`已找到${videoCount}个视频`);
                    } else if (imageCount > 0) {
                        new Notice(`已找到${imageCount}张图片`);
                    }
                } else {
                    new Notice('已开启视频学习模式（未找到媒体）');
                }
            }
            
            state.manualActivation = false;
        } catch (error) {
            console.error('显示视频学习视图失败:', error);
            new Notice('开启失败: ' + error.message);
            
            if (state) {
                this.restoreOriginalView(activeView, state);
                this.cleanupView(state);
            }
        }
    }

    removeMediaLinesFromMarkdown(markdownContent, mediaContent) {
        const lines = markdownContent.split('\n');
        const mediaLines = new Set(mediaContent.map(m => m.originalLine));
        const filteredLines = lines.filter(line => !mediaLines.has(line));
        return filteredLines.join('\n');
    }

    // 从YAML frontmatter中提取媒体链接
    extractMediaFromFrontmatter(frontmatter, mediaContent, onlineDomains, currentFilePath) {
        // 查找可能包含视频链接的属性
        const videoProps = ['video', 'videos', 'media', 'youtube', 'bilibili', 'vimeo', 'videoUrl', 'video-url'];
        
        for (const prop of videoProps) {
            if (frontmatter[prop]) {
                const value = frontmatter[prop];
                this.processMediaValue(value, mediaContent, onlineDomains, currentFilePath, prop);
            }
        }
    }
    
    // 从内联属性中提取媒体链接
    extractMediaFromProperties(properties, mediaContent, onlineDomains, currentFilePath) {
        // 查找可能包含视频链接的属性
        const videoProps = ['video', 'videos', 'media', 'youtube', 'bilibili', 'vimeo', 'videoUrl', 'video-url'];
        
        for (const prop of videoProps) {
            if (properties[prop]) {
                const value = properties[prop][0]?.value || properties[prop];
                this.processMediaValue(value, mediaContent, onlineDomains, currentFilePath, prop);
            }
        }
    }
    
    // 处理媒体属性值
    processMediaValue(value, mediaContent, onlineDomains, currentFilePath, propName) {
        // 处理数组值
        if (Array.isArray(value)) {
            value.forEach(item => {
                this.processMediaValue(item, mediaContent, onlineDomains, currentFilePath, propName);
            });
            return;
        }
        
        // 处理字符串值
        if (typeof value === 'string') {
            const url = value.trim();
            if (url) {
                this.createMediaItemFromUrl(url, mediaContent, onlineDomains, currentFilePath, propName);
            }
        }
        
        // 处理对象值（如果包含url属性）
        if (typeof value === 'object' && value !== null && value.url) {
            this.createMediaItemFromUrl(value.url, mediaContent, onlineDomains, currentFilePath, propName);
        }
    }
    
    // 从URL创建媒体项
    createMediaItemFromUrl(url, mediaContent, onlineDomains, currentFilePath, propName) {
        let processedUrl = url;
        
        // 处理单独的BV号（例如：BV12erzBoEY3:1）
        const bvRegex = /^(BV[\w]+)(:\d+)?$/;
        const bvMatch = processedUrl.match(bvRegex);
        if (bvMatch) {
            const bvid = bvMatch[1];
            const timePart = bvMatch[2] || '';
            const timestamp = timePart ? `?t=${timePart.substring(1)}` : '';
            processedUrl = `https://www.bilibili.com/video/${bvid}${timestamp}`;
        }
        
        const resolvedUrl = this.resolveMediaPath(processedUrl, currentFilePath);
        const urlLower = resolvedUrl.toLowerCase();
        
        // 检查是否为网络视频
        let isNetworkVideo = false;
        for (const domain of onlineDomains) {
            if (urlLower.includes(domain)) {
                isNetworkVideo = true;
                break;
            }
        }
        
        if (isNetworkVideo) {
            let iframeHtml = null;
            
            // YouTube链接转换为嵌入链接
            if (urlLower.includes('youtube.com/watch?v=') || urlLower.includes('youtu.be/')) {
                let videoId = '';
                if (urlLower.includes('youtube.com/watch?v=')) {
                    videoId = resolvedUrl.split('v=')[1]?.split('&')[0];
                } else if (urlLower.includes('youtu.be/')) {
                    videoId = resolvedUrl.split('youtu.be/')[1]?.split('?')[0];
                }
                if (videoId) {
                    iframeHtml = `<iframe width="560" height="315" src="https://www.youtube.com/embed/${videoId}?enablejsapi=1" title="YouTube视频" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
                }
            }
            // Bilibili链接转换为嵌入链接
            else if (urlLower.includes('bilibili.com/video/')) {
                const bvidMatch = resolvedUrl.match(/bilibili\.com\/video\/(BV[\w]+)/);
                if (bvidMatch && bvidMatch[1]) {
                    const bvid = bvidMatch[1];
                    // 提取page参数
                    const pageMatch = resolvedUrl.match(/[?&]p=([^&]+)/) || resolvedUrl.match(/[?&]page=([^&]+)/);
                    const page = pageMatch ? pageMatch[1] : '1';
                    // 提取时间戳参数
                    const timeMatch = resolvedUrl.match(/[?&]t=([^&]+)/);
                    let startTime = '';
                    if (timeMatch) {
                        startTime = `&t=${timeMatch[1]}`;
                    }
                    iframeHtml = `<iframe src="https://player.bilibili.com/player.html?bvid=${bvid}&page=${page}${startTime}" scrolling="no" border="0" frameborder="no" framespacing="0" allowfullscreen="true" style="width:100%;height:100%"></iframe>`;
                }
            }
            // Vimeo链接转换为嵌入链接
            else if (urlLower.includes('vimeo.com/')) {
                const vimeoMatch = resolvedUrl.match(/vimeo\.com\/(\d+)/);
                if (vimeoMatch && vimeoMatch[1]) {
                    iframeHtml = `<iframe src="https://player.vimeo.com/video/${vimeoMatch[1]}?api=1" width="640" height="360" frameborder="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen style="width:100%;height:100%"></iframe>`;
                }
            }
            
            if (iframeHtml) {
                mediaContent.push({
                    type: 'video',
                    url: resolvedUrl,
                    alt: `从${propName}属性提取的视频`,
                    originalLine: `<!-- ${propName}: ${url} -->`,
                    lineIndex: -1,
                    isIframe: true,
                    iframeHtml: iframeHtml
                });
            }
        }
    }
    
    extractMediaFromMarkdown(markdownContent, currentFilePath) {
        const mediaContent = [];
        const documentLines = [];
        const lines = markdownContent.split('\n');
        
        const videoExtensions = this.settings.videoExtensions.split(',').map(ext => ext.trim().toLowerCase());
        const imageExtensions = this.settings.imageExtensions.split(',').map(ext => ext.trim().toLowerCase());
        const onlineDomains = this.settings.onlineVideoDomains.split(',').map(domain => domain.trim().toLowerCase());

        // 从文件元数据中提取网络视频链接
        try {
            const file = this.app.vault.getAbstractFileByPath(currentFilePath);
            if (file && file instanceof TFile) {
                const cache = this.app.metadataCache.getFileCache(file);
                if (cache) {
                    // 处理YAML frontmatter
                    if (cache.frontmatter) {
                        this.extractMediaFromFrontmatter(cache.frontmatter, mediaContent, onlineDomains, currentFilePath);
                    }
                    
                    // 处理内联属性
                    if (cache.properties) {
                        this.extractMediaFromProperties(cache.properties, mediaContent, onlineDomains, currentFilePath);
                    }
                }
            }
        } catch (error) {
            console.error('从属性中提取媒体失败:', error);
        }

        // 为 frontmatter/属性中的媒体分配索引（位于文档开头，无正文锚点）
        mediaContent.forEach((m, idx) => {
            m.mediaIndex = idx;
            if (m.lineIndex === undefined) m.lineIndex = -1;
        });

        // 遍历每一行，提取该行中的所有图片/视频
        let inCodeBlock = false;
        let codeBlockStart = -1;
        
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const trimmedLine = line.trim();
            
            // 检测围栏代码块开始/结束
            if (trimmedLine.startsWith('```') || trimmedLine.startsWith('~~~')) {
                if (!inCodeBlock) {
                    // 代码块开始
                    inCodeBlock = true;
                    codeBlockStart = i;
                    documentLines.push(line);
                } else {
                    // 代码块结束
                    inCodeBlock = false;
                    codeBlockStart = -1;
                    documentLines.push(line);
                }
                continue;
            }
            
            // 在代码块内部，尝试提取图片媒体
            if (inCodeBlock && codeBlockStart >= 0) {
                // 检查是否为代码块内的图片行
                const codeBlockLanguage = lines[codeBlockStart].trim().replace(/^[`~]+/, '').trim().toLowerCase();
                
                // 只有在特定的媒体相关代码块中才提取图片
                // duallink-gallery 等代码块内的图片需要提取
                const mediaBlockLanguages = ['duallink-gallery', 'gallery', 'image-gallery', 'media-gallery'];
                const isMediaBlock = mediaBlockLanguages.some(lang => codeBlockLanguage === lang);
                
                if (isMediaBlock) {
                    const mediaItems = this.extractMediaItemsFromLine(
                        line, i, currentFilePath, videoExtensions, imageExtensions, onlineDomains
                    );
                    
                    if (mediaItems.length > 0) {
                        const placeholders = [];
                        for (const item of mediaItems) {
                            item.mediaIndex = mediaContent.length;
                            mediaContent.push(item);
                            placeholders.push(`<span class="bl-media-anchor" data-media-index="${item.mediaIndex}"></span>`);
                        }
                        documentLines.push(placeholders.join(''));
                    } else {
                        documentLines.push(line);
                    }
                } else {
                    documentLines.push(line);
                }
                continue;
            }
            
            // 正常行（非代码块内）
            // 处理跨多行的 iframe 标签：当前行含未闭合的 <iframe 开始标签时，向后拼接直到出现 ">"
            if (this.hasUnclosedIframeTag(line)) {
                let mergedLine = line;
                let j = i;
                while (this.hasUnclosedIframeTag(mergedLine) && j + 1 < lines.length) {
                    j++;
                    mergedLine += '\n' + lines[j];
                }
                
                const mergedItems = this.extractMediaItemsFromLine(
                    mergedLine, i, currentFilePath, videoExtensions, imageExtensions, onlineDomains
                );
                
                if (mergedItems.length > 0) {
                    // 用不可见锚点占位符替换媒体块，保留原文位置用于滚动联动
                    const placeholders = [];
                    for (const item of mergedItems) {
                        item.mediaIndex = mediaContent.length;
                        mediaContent.push(item);
                        placeholders.push(`<span class="bl-media-anchor" data-media-index="${item.mediaIndex}"></span>`);
                    }
                    documentLines.push(placeholders.join(''));
                } else {
                    // 未提取到媒体时原样保留合并的行
                    for (let k = i; k <= j; k++) {
                        documentLines.push(lines[k]);
                    }
                }
                i = j;
                continue;
            }
            
            const mediaItems = this.extractMediaItemsFromLine(
                line, i, currentFilePath, videoExtensions, imageExtensions, onlineDomains
            );
            
            if (mediaItems.length > 0) {
                // 用不可见锚点占位符替换媒体行，保留原文位置用于滚动联动
                const placeholders = [];
                for (const item of mediaItems) {
                    item.mediaIndex = mediaContent.length;
                    mediaContent.push(item);
                    placeholders.push(`<span class="bl-media-anchor" data-media-index="${item.mediaIndex}"></span>`);
                }
                documentLines.push(placeholders.join(''));
            } else {
                documentLines.push(line);
            }
        }
        return {
            mediaContent: mediaContent,
            documentContent: documentLines.join('\n')
        };
    }

    // 判断文本中最后一个 <iframe 开始标签是否未闭合（用于跨行标签合并）
    hasUnclosedIframeTag(text) {
        const idx = text.lastIndexOf('<iframe');
        if (idx === -1) return false;
        return !text.substring(idx + 7).includes('>');
    }

    // 从一行中提取所有图片/视频媒体项
    extractMediaItemsFromLine(line, lineIndex, currentFilePath, videoExtensions, imageExtensions, onlineDomains) {
        const items = [];
        // 匹配 markdown 图片/嵌入、wiki 嵌入、<video>/<img>/<iframe> 标签
        // iframe 捕获整个标签（src 支持单/双引号），保留原始属性以便还原
        const mediaRegex = /!\[([^\]]*)\]\(<([^>]*)>\)|!\[([^\]]*)\]\(([^)\s]+)[^)]*\)|!\[\[([^\]]+)\]\]|<video[^>]*src="([^"]+)"[^>]*>|<img[^>]*src="([^"]+)"[^>]*>|(<iframe\b[^>]*>)/gi;
        let match;
        while ((match = mediaRegex.exec(line)) !== null) {
            let url = null;
            let altText = '';
            let iframeTag = null;
            if (match[2] !== undefined || match[4] !== undefined) {
                // ![](<url>) 或 ![](url)
                if (match[2] !== undefined) {
                    // 尖括号形式：URL 中可含空格和括号（如 <file:///E:\图片库\1 (139).jpg>）
                    url = match[2].trim();
                    altText = match[1] || '';
                } else {
                    url = match[4].split(' ')[0];
                    altText = match[3] || '';
                }
            } else if (match[5] !== undefined) {
                // ![[file|alt]]
                const parts = match[5].split('|');
                url = parts[0].trim();
                altText = (parts[1] || '').trim();
            } else if (match[6] !== undefined) {
                // <video src="...">
                url = match[6];
            } else if (match[7] !== undefined) {
                // <img src="...">
                url = match[7];
            } else if (match[8] !== undefined) {
                // <iframe ...>：解析 src（支持单/双引号），并保留原始标签
                iframeTag = match[8];
                const srcMatch = iframeTag.match(/src\s*=\s*(["'])(.*?)\1/i);
                if (srcMatch) {
                    // 去除反引号等包裹字符，避免路径解析失败
                    url = srcMatch[2].replace(/`/g, '');
                }
            }
            if (!url) continue;
            
            const item = this.buildMediaItemFromUrl(url, altText, line, lineIndex, currentFilePath, videoExtensions, imageExtensions, onlineDomains, iframeTag);
            if (item) {
                // 遵循设置中的提取开关
                if (item.type === 'video' && !this.settings.extractVideoFromContent) continue;
                if (item.type === 'image' && !this.settings.extractImagesFromContent) continue;
                items.push(item);
            }
            // 防止零宽度匹配导致死循环
            if (match.index === mediaRegex.lastIndex) {
                mediaRegex.lastIndex++;
            }
        }
        return items;
    }
    
    // 根据URL构建媒体项（区分网络视频/本地视频/图片）
    buildMediaItemFromUrl(url, altText, line, lineIndex, currentFilePath, videoExtensions, imageExtensions, onlineDomains, iframeTag = null) {
        // 处理单独的BV号（例如：BV12erzBoEY3:1）
        const bvRegex = /^(BV[\w]+)(:\d+)?$/;
        const bvMatch = url.match(bvRegex);
        let processedUrl = url;
        if (bvMatch) {
            const bvid = bvMatch[1];
            const timePart = bvMatch[2] || '';
            const timestamp = timePart ? `?t=${timePart.substring(1)}` : '';
            processedUrl = `https://www.bilibili.com/video/${bvid}${timestamp}`;
        }
        
        const resolvedUrl = this.resolveMediaPath(processedUrl, currentFilePath);
        const urlLower = resolvedUrl.toLowerCase();
        
        // 检查是否为网络视频URL，生成iframe嵌入代码
        if (this.settings.supportOnlineVideo) {
            for (const domain of onlineDomains) {
                if (urlLower.includes(domain)) {
                    let iframeHtml = null;
                    // YouTube链接转换为嵌入链接
                    if (urlLower.includes('youtube.com/watch?v=') || urlLower.includes('youtu.be/')) {
                        let videoId = '';
                        if (urlLower.includes('youtube.com/watch?v=')) {
                            videoId = resolvedUrl.split('v=')[1]?.split('&')[0];
                        } else if (urlLower.includes('youtu.be/')) {
                            videoId = resolvedUrl.split('youtu.be/')[1]?.split('?')[0];
                        }
                        if (videoId) {
                            iframeHtml = `<iframe width="560" height="315" src="https://www.youtube.com/embed/${videoId}?enablejsapi=1" title="${altText}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
                        }
                    }
                    // Bilibili链接转换为嵌入链接
                    else if (urlLower.includes('bilibili.com/video/')) {
                        const bvidMatch = resolvedUrl.match(/bilibili\.com\/video\/(BV[\w]+)/);
                        if (bvidMatch && bvidMatch[1]) {
                            const bvid = bvidMatch[1];
                            const pageMatch = resolvedUrl.match(/[?&]p=([^&]+)/) || resolvedUrl.match(/[?&]page=([^&]+)/);
                            const page = pageMatch ? pageMatch[1] : '1';
                            const timeMatch = resolvedUrl.match(/[?&]t=([^&]+)/);
                            let startTime = '';
                            if (timeMatch) {
                                startTime = `&t=${timeMatch[1]}`;
                            }
                            iframeHtml = `<iframe src="https://player.bilibili.com/player.html?bvid=${bvid}&page=${page}${startTime}" scrolling="no" border="0" frameborder="no" framespacing="0" allowfullscreen="true" style="width:100%;height:100%"></iframe>`;
                        }
                    }
                    // Vimeo链接转换为嵌入链接
                    else if (urlLower.includes('vimeo.com/')) {
                        const vimeoMatch = resolvedUrl.match(/vimeo\.com\/(\d+)/);
                        if (vimeoMatch && vimeoMatch[1]) {
                            iframeHtml = `<iframe src="https://player.vimeo.com/video/${vimeoMatch[1]}?api=1" width="640" height="360" frameborder="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen style="width:100%;height:100%"></iframe>`;
                        }
                    }
                    
                    if (iframeHtml) {
                        return {
                            type: 'video',
                            url: resolvedUrl,
                            alt: altText,
                            originalLine: line,
                            lineIndex: lineIndex,
                            isIframe: true,
                            iframeHtml: iframeHtml
                        };
                    }
                    break;
                }
            }
        }
        
        // 检查是否为本地视频文件
        if (this.isVideoFile(resolvedUrl, videoExtensions, onlineDomains)) {
            return {
                type: 'video',
                url: resolvedUrl,
                alt: altText,
                originalLine: line,
                lineIndex: lineIndex,
                isIframe: false
            };
        }
        
        // 检查是否为图片文件
        if (this.isImageFile(resolvedUrl, imageExtensions)) {
            return {
                type: 'image',
                url: resolvedUrl,
                alt: altText,
                originalLine: line,
                lineIndex: lineIndex
            };
        }
        
        // iframe 兜底：非知名视频域名、非本地媒体文件的 iframe（网页、本地HTML等）也解析显示
        if (iframeTag) {
            const resolvedTag = iframeTag.replace(/src\s*=\s*(["'])(.*?)\1/i, `src="${resolvedUrl}"`);
            return {
                type: 'video',
                url: resolvedUrl,
                alt: altText || url,
                originalLine: line,
                lineIndex: lineIndex,
                isIframe: true,
                iframeHtml: resolvedTag
            };
        }
        
        return null;
    }

    isVideoFile(url, extensions, onlineDomains) {
        if (!url) return false;
        
        const urlLower = url.toLowerCase();
        
        // 检查是否为单独的BV号（例如：BV12erzBoEY3:1）
        const bvRegex = /^(BV[\w]+)(:\d+)?$/;
        if (bvRegex.test(url)) {
            return true;
        }
        
        if (this.settings.supportOnlineVideo) {
            for (const domain of onlineDomains) {
                if (urlLower.includes(domain)) {
                    return true;
                }
            }
        }
        
        for (const ext of extensions) {
            if (urlLower.endsWith('.' + ext) || urlLower.includes('.' + ext + '?')) {
                return true;
            }
        }
        
        return false;
    }

    isImageFile(url, extensions) {
        if (!url) return false;
        
        const urlLower = url.toLowerCase();
        for (const ext of extensions) {
            if (urlLower.endsWith('.' + ext) || urlLower.includes('.' + ext + '?')) {
                return true;
            }
        }
        
        return false;
    }

    resolveMediaPath(mediaPath, currentFilePath) {
        if (!mediaPath) return null;
        
        // 协议相对 URL（//host/path）补全为 https，避免在 Obsidian 的 app:// 环境下解析失败
        if (mediaPath.startsWith('//')) {
            return 'https:' + mediaPath;
        }
        
        if (mediaPath.startsWith('http://') || mediaPath.startsWith('https://')) {
            return mediaPath;
        }
        
        // 处理 file:/// 协议引用的库外文件（如 file:///E:\图片库\1 (139).jpg）
        if (mediaPath.startsWith('file:///')) {
            try {
                // 去掉 file:/// 前缀，还原为文件系统绝对路径（正斜杠形式），加载时由 fs 读取
                let filePath = mediaPath.substring(8);
                if (filePath.includes('%')) {
                    filePath = decodeURIComponent(filePath);
                }
                return filePath.replace(/\\/g, '/');
            } catch (error) {
                console.error('解析 file:// 路径失败:', error);
                return mediaPath;
            }
        }
        
        if (mediaPath.includes(']]')) {
            mediaPath = mediaPath.replace(/\[\[|\]\]/g, '');
        }
        
        try {
            const mediaFile = this.app.metadataCache.getFirstLinkpathDest(
                mediaPath,
                currentFilePath
            );
            
            if (mediaFile && mediaFile instanceof TFile) {
                return this.app.vault.getResourcePath(mediaFile);
            }
        } catch (error) {
            console.error('解析媒体路径失败:', error);
        }
        
        return mediaPath;
    }

    isExternalFile(url) {
        // Windows 绝对路径（如 E:/BaiduSyncdisk/图片库/1 (139).jpg）视为库外文件
        return /^[a-zA-Z]:\//.test(url || '');
    }

    loadExternalFileAsBlobUrl(filePath) {
        return new Promise((resolve) => {
            try {
                const fs = require('fs');
                fs.readFile(filePath, (err, data) => {
                    if (err) {
                        console.error('读取库外文件失败:', filePath, err);
                        resolve(null);
                        return;
                    }
                    const ext = (filePath.split('.').pop() || '').toLowerCase();
                    const mimeMap = {
                        jpg: 'image/jpeg', jpeg: 'image/jpeg', jpe: 'image/jpeg', png: 'image/png',
                        gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', svg: 'image/svg+xml',
                        mp4: 'video/mp4', webm: 'video/webm', ogv: 'video/ogg', mov: 'video/quicktime',
                        m4v: 'video/x-m4v', mkv: 'video/x-matroska', avi: 'video/x-msvideo',
                        wmv: 'video/x-ms-wmv', flv: 'video/x-flv'
                    };
                    const blob = new Blob([data], { type: mimeMap[ext] || 'application/octet-stream' });
                    resolve(URL.createObjectURL(blob));
                });
            } catch (error) {
                console.error('读取库外文件异常:', error);
                resolve(null);
            }
        });
    }

    createVideoLearningSystem(activeView, state) {
        const container = activeView.containerEl;
        // 将视图根元素设为定位上下文，确保绝对定位的插件容器精确填满可视区域
        container.style.position = 'relative';
        
        const existingContainer = container.querySelector('.video-learning-container');
        if (existingContainer) {
            existingContainer.remove();
        }
        
        const videoContainer = container.createDiv({ cls: 'video-learning-container' });
        videoContainer.style.display = 'flex';
        videoContainer.style.width = '100%';
        videoContainer.style.height = '100%';
        videoContainer.style.minHeight = '0';
        videoContainer.style.overflow = 'hidden';
        videoContainer.style.boxSizing = 'border-box';
        state.domRefs.container = videoContainer;

        const mediaColumn = this.createMediaColumn(state);
        videoContainer.appendChild(mediaColumn);

        const documentColumn = this.createDocumentColumn(state);
        videoContainer.appendChild(documentColumn);

        state.domRefs.mediaColumn = mediaColumn;
        state.domRefs.documentColumn = documentColumn;
        state.domRefs.mediaContainer = mediaColumn.querySelector('.media-container');

        // 应用期刊主题色（--mag-accent）
        this.applyMagazineAccent(videoContainer);


        // 确保状态中的编辑器模式与设置一致
        state.editorMode = this.settings.editorMode;
        
        // 保存对原始编辑器的引用
        state.originalEditor = activeView.editor;
        state.originalView = activeView;
        
        // 根据设置初始化显示模式
        // 保存对原始编辑器容器的引用
        const originalEditorContainer = activeView.containerEl.querySelector('.view-content');
        if (originalEditorContainer) {
            if (state.editorMode === 'edit') {
                // 编辑模式（实时阅览）：使用Obsidian的内置实时预览编辑器
                activeView.setMode(MarkdownView.MODE_PREVIEW);
                
                // 直接将原始编辑器容器添加到文档列
                documentColumn.appendChild(originalEditorContainer);
                
                // 保存对原始编辑器容器的引用
                state.domRefs.originalContentEl = originalEditorContainer;
                
                // 绑定滚动联动（基于 CodeMirror 行坐标）
                this.setupLivePreviewScrollSync(state);
            } else {
                // 预览模式：直接渲染Markdown内容
                // 隐藏原始编辑器容器
                originalEditorContainer.style.display = 'none';
                
                // 创建文档内容容器
                const documentContent = document.createElement('div');
                documentContent.className = 'document-content';
                documentContent.style.flex = '1';
                documentContent.style.height = '100%';
                documentContent.style.overflowY = 'auto';
                documentContent.style.overflowX = 'hidden';
                documentContent.style.boxSizing = 'border-box';
                documentContent.style.padding = '25px';
                
                // 添加到文档列
                documentColumn.appendChild(documentContent);
                
                // 保存对文档内容容器的引用
                state.domRefs.documentContent = documentContent;
                
                // 渲染Markdown内容（媒体行已替换为不可见锚点，并绑定滚动联动）
                this.renderPreviewContent(state);
            }
        }
        
        // 确保编辑器内容能够自动保存到源文档
        this.initEditorAutoSave(state, activeView);
        
        // 注入杂志页眉/页脚（文档名 + 章节联动）
        this.createArticleChrome(state);
        
        this.setupLinkHandlers(state);
        // 注意：移除了 setupTitleDoubleClickHandler 调用，因为这个方法不存在
        
        // 新增：设置双击切换模式
        this.setupDoubleClickHandler(state);
        

        
        // 加载媒体和文档内容
        this.loadMediaContent(state);
        this.loadDocumentContent(state);
    }

    // ======================== 杂志感增强：主题色 / 页眉页脚 / 图注 ========================

    // 应用期刊主题色（覆盖 --mag-accent 变量）
    applyMagazineAccent(container) {
        const accents = {
            sepia: '#8C6B4F',
            navy: '#3B4A6B',
            wine: '#7A3B46',
            inherit: 'var(--interactive-accent)'
        };
        const color = accents[this.settings.magazineAccent] || '#8C6B4F';
        
        // 如果指定了 container，直接应用
        if (container) {
            container.style.setProperty('--mag-accent', color);
            return;
        }
        
        // 否则遍历所有已激活的视图状态，确保多视图场景下也生效
        for (const [, state] of this.viewStates) {
            if (state.isActive && state.domRefs?.container) {
                state.domRefs.container.style.setProperty('--mag-accent', color);
            }
        }
    }

    // 获取当前文档标题（去扩展名）
    getDocumentTitle(state) {
        if (!state?.currentFile) return '';
        const fileName = state.currentFile.split('/').pop() || state.currentFile;
        return fileName.replace(/\.(md|markdown)$/i, '');
    }

    // 获取当前滚动位置对应的章节标题（页脚联动）
    getCurrentSection(state) {
        const content = state?.domRefs?.documentContent;
        if (!content) return '';
        const contentRect = content.getBoundingClientRect();
        const viewportTop = contentRect.top + 60;
        let current = '';
        content.querySelectorAll('h1, h2, h3').forEach((heading) => {
            if (heading.getBoundingClientRect().top <= viewportTop) {
                current = heading.textContent.trim();
            }
        });
        return current;
    }

    // 创建杂志页眉/页脚（文档名 + ARTICLE 标签 + 章节联动）
    createArticleChrome(state) {
        const column = state?.domRefs?.documentColumn;
        if (!column) return;
        
        // 移除旧的页眉/页脚（模式切换会清空子元素后重建）
        if (state.domRefs.articleHeader) state.domRefs.articleHeader.remove();
        if (state.domRefs.articleFooter) state.domRefs.articleFooter.remove();
        
        // 页眉
        const header = document.createElement('div');
        header.className = 'article-header';
        
        const title = document.createElement('span');
        title.className = 'article-title';
        title.textContent = this.getDocumentTitle(state) || 'UNTITLED';
        
        const tag = document.createElement('span');
        tag.className = 'article-tag';
        tag.textContent = 'ARTICLE';
        
        header.appendChild(title);
        header.appendChild(tag);
        column.insertBefore(header, column.firstChild);
        state.domRefs.articleHeader = header;
        state.domRefs.articleTitle = title;
        
        // 页脚
        const footer = document.createElement('div');
        footer.className = 'article-footer';
        
        const brand = document.createElement('span');
        brand.className = 'footer-brand';
        brand.textContent = 'BL · 视频学习';
        
        const section = document.createElement('span');
        section.className = 'footer-section';
        section.textContent = this.getCurrentSection(state) || this.getDocumentTitle(state) || 'INTRODUCTION';
        
        footer.appendChild(brand);
        footer.appendChild(section);
        column.appendChild(footer);
        state.domRefs.articleFooter = footer;
        state.domRefs.articleSection = section;
    }

    // 更新页脚当前章节（滚动联动时调用）
    updateArticleSection(state) {
        const section = state?.domRefs?.articleSection;
        if (!section) return;
        if (state?.editorMode === 'edit') return; // 编辑模式隐藏页脚
        const current = this.getCurrentSection(state) || this.getDocumentTitle(state) || 'INTRODUCTION';
        if (section.textContent !== current) {
            section.textContent = current;
        }
    }

    // 更新媒体图注（FIG. 编号 — 文件名）
    updateMediaCaption(state) {
        const caption = state?.domRefs?.mediaCaption;
        if (!caption) return;
        const media = state.mediaContent?.[state.currentMediaIndex];
        if (!media) return;
        const num = String(state.currentMediaIndex + 1).padStart(2, '0');
        let name = media.alt || '';
        if (!name) {
            const fileName = (media.url || '').split('?')[0].split('/').pop();
            name = fileName || (media.type === 'video' ? 'Video' : 'Photo');
        }
        caption.innerHTML = '';
        const label = document.createElement('span');
        label.className = 'caption-label';
        label.textContent = `FIG. ${num}`;
        const text = document.createElement('span');
        text.className = 'caption-text';
        text.textContent = `— ${name}`;
        text.title = name;
        caption.appendChild(label);
        caption.appendChild(text);
    }

    createMediaColumn(state) {
        const column = document.createElement('div');
        column.className = 'media-column';
        
        // 左右栏固定各占 50%
        const width = 50;
        column.style.width = `${width}%`;
        column.style.flex = `0 0 ${width}%`;
        column.style.display = 'flex';
        column.style.flexDirection = 'column';
        column.style.height = '100%';
        column.style.minHeight = '0';
        column.style.overflowY = 'auto';
        column.style.overflowX = 'hidden';
        column.style.boxSizing = 'border-box';
        
        const mediaContainer = document.createElement('div');
        mediaContainer.className = 'media-container';
        mediaContainer.style.flex = '1';
        mediaContainer.style.minHeight = '0';
        mediaContainer.style.overflow = 'visible';
        mediaContainer.style.boxSizing = 'border-box';
        
        column.appendChild(mediaContainer);
        
        // 媒体图注（FIG. 编号 — 文件名）
        const caption = document.createElement('div');
        caption.className = 'media-caption';
        column.appendChild(caption);
        state.domRefs.mediaCaption = caption;
        
        if (state.mediaContent.length > 1) {
            const controls = this.createMediaControls(state);
            column.appendChild(controls);
            state.domRefs.mediaControls = controls;
        }

        state.domRefs.mediaContainer = mediaContainer;
        return column;
    }

    createMediaControls(state) {
        const controls = document.createElement('div');
        controls.className = 'media-controls';

        const prevBtn = document.createElement('button');
        prevBtn.className = 'media-prev';
        prevBtn.innerHTML = '←';
        prevBtn.title = '上一个媒体';
        prevBtn.addEventListener('click', () => {
            state.currentMediaIndex = (state.currentMediaIndex - 1 + state.mediaContent.length) % state.mediaContent.length;
            this.loadCurrentMedia(state);
        });

        const typeName = document.createElement('span');
        typeName.className = 'media-type-name';

        const dotsContainer = document.createElement('span');
        dotsContainer.className = 'media-dots';

        const pageInfo = document.createElement('span');
        pageInfo.className = 'media-page-info';

        const nextBtn = document.createElement('button');
        nextBtn.className = 'media-next';
        nextBtn.innerHTML = '→';
        nextBtn.title = '下一个媒体';
        nextBtn.addEventListener('click', () => {
            state.currentMediaIndex = (state.currentMediaIndex + 1) % state.mediaContent.length;
            this.loadCurrentMedia(state);
        });

        controls.appendChild(prevBtn);
        controls.appendChild(typeName);
        controls.appendChild(dotsContainer);
        controls.appendChild(pageInfo);
        controls.appendChild(nextBtn);

        state.domRefs.pageInfo = pageInfo;
        state.domRefs.typeName = typeName;
        state.domRefs.dotsContainer = dotsContainer;
        this.updatePageInfo(state);

        return controls;
    }

    updatePageInfo(state) {
        if (state.mediaContent.length > 0) {
            const current = state.currentMediaIndex + 1;
            const total = state.mediaContent.length;
            const mediaType = state.mediaContent[state.currentMediaIndex].type === 'video' ? 'Video' : 'Photo';

            if (state.domRefs.typeName) {
                state.domRefs.typeName.textContent = mediaType;
            }
            if (state.domRefs.pageInfo) {
                state.domRefs.pageInfo.textContent = `${String(current).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
            }
            if (state.domRefs.dotsContainer) {
                state.domRefs.dotsContainer.innerHTML = '';
                for (let i = 0; i < total; i++) {
                    const dot = document.createElement('span');
                    dot.className = 'media-dot' + (i === state.currentMediaIndex ? ' active' : '');
                    state.domRefs.dotsContainer.appendChild(dot);
                }
            }
            
            // 更新媒体图注
            this.updateMediaCaption(state);
        }
    }

    loadMediaContent(state) {
        if (!state?.domRefs?.mediaContainer) return;
        
        const mediaContainer = state.domRefs.mediaContainer;
        
        if (state.mediaContent.length === 0) {
            this.showNoMediaMessage(state);
            return;
        }
        
        this.loadCurrentMedia(state);
    }

    loadCurrentMedia(state) {
        if (!state?.domRefs?.mediaContainer || state.mediaContent.length === 0) return;
        
        const mediaContainer = state.domRefs.mediaContainer;
        mediaContainer.innerHTML = '';
        
        const media = state.mediaContent[state.currentMediaIndex];
        
        if (media.type === 'video') {
            this.loadVideo(state, media.url, media);
        } else if (media.type === 'image') {
            this.loadImage(state, media.url, media.alt);
        }
        
        this.updatePageInfo(state);
    }

    async loadVideo(state, videoSrc, mediaItem = null) {
        if (!state?.domRefs?.mediaContainer) return;
        
        const mediaContainer = state.domRefs.mediaContainer;
        
        let processedSrc = videoSrc;
        
        // 处理单独的BV号（例如：BV12erzBoEY3:1）
        const bvRegex = /^(BV[\w]+)(:\d+)?$/;
        const bvMatch = processedSrc.match(bvRegex);
        if (bvMatch) {
            const bvid = bvMatch[1];
            const timePart = bvMatch[2] || '';
            const timestamp = timePart ? `?t=${timePart.substring(1)}` : '';
            processedSrc = `https://www.bilibili.com/video/${bvid}${timestamp}`;
        }
        
        const urlLower = processedSrc.toLowerCase();
        const onlineDomains = this.settings.onlineVideoDomains.split(',').map(d => d.trim().toLowerCase());
        let isOnlineVideo = onlineDomains.some(domain => urlLower.includes(domain));
        
        // 额外检查：如果是单独的BV号，直接识别为网络视频
        if (!isOnlineVideo && processedSrc.match(bvRegex)) {
            isOnlineVideo = true;
        }
        
        // 显式 iframe 标签始终渲染；在线视频域名链接仍受“支持在线视频”开关控制
        if (mediaItem?.isIframe || (isOnlineVideo && this.settings.supportOnlineVideo)) {
            const videoWrapper = document.createElement('div');
            videoWrapper.className = 'online-video-wrapper';
            
            let iframe;
            if (mediaItem?.iframeHtml) {
                // 处理已有的iframe代码
                let html = mediaItem.iframeHtml;
                
                // 为YouTube iframe添加enablejsapi参数
                if (html.includes('youtube.com/embed/')) {
                    if (!html.includes('enablejsapi')) {
                        html = html.replace('youtube.com/embed/', 'youtube.com/embed/?enablejsapi=1&');
                    }
                }
                // 为Vimeo iframe添加api参数
                else if (html.includes('player.vimeo.com/video/')) {
                    if (!html.includes('api=')) {
                        html = html.replace('player.vimeo.com/video/', 'player.vimeo.com/video/?api=1&');
                    }
                }
                
                videoWrapper.innerHTML = html;
                iframe = videoWrapper.querySelector('iframe');
            } else {
                iframe = document.createElement('iframe');
                iframe.className = 'online-video-player';
                
                let embedUrl = processedSrc;
                
                if (urlLower.includes('player.bilibili.com')) {
                    iframe.setAttribute('scrolling', 'no');
                    iframe.setAttribute('border', '0');
                    iframe.setAttribute('frameborder', 'no');
                    iframe.setAttribute('framespacing', '0');
                    iframe.setAttribute('allowfullscreen', 'true');
                    iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
                } else if (urlLower.includes('youtube.com') || urlLower.includes('youtu.be')) {
                    let videoId = '';
                    if (urlLower.includes('youtube.com/watch?v=')) {
                        videoId = processedSrc.split('v=')[1]?.split('&')[0];
                    } else if (urlLower.includes('youtu.be/')) {
                        videoId = processedSrc.split('youtu.be/')[1]?.split('?')[0];
                    }
                    
                    if (videoId) {
                        // 添加enablejsapi=1参数以启用YouTube JavaScript API
                        embedUrl = `https://www.youtube.com/embed/${videoId}?enablejsapi=1`;
                        iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture');
                        iframe.setAttribute('allowfullscreen', 'true');
                    }
                } else if (urlLower.includes('vimeo.com')) {
                    const matches = processedSrc.match(/vimeo\.com\/(\d+)/);
                    if (matches && matches[1]) {
                        // 添加api=1参数以启用Vimeo JavaScript API
                        embedUrl = `https://player.vimeo.com/video/${matches[1]}?api=1`;
                        iframe.setAttribute('allow', 'autoplay; fullscreen; picture-in-picture');
                    }
                }
                // 处理B站视频
                else if (urlLower.includes('bilibili.com/video/')) {
                    const bvidMatch = processedSrc.match(/bilibili\.com\/video\/(BV[\w]+)/);
                    if (bvidMatch && bvidMatch[1]) {
                        const bvid = bvidMatch[1];
                        // 提取page参数
                        const pageMatch = processedSrc.match(/[?&]p=([^&]+)/) || processedSrc.match(/[?&]page=([^&]+)/);
                        const page = pageMatch ? pageMatch[1] : '1';
                        // 提取时间戳参数
                        const timeMatch = processedSrc.match(/[?&]t=([^&]+)/);
                        let startTime = '';
                        if (timeMatch) {
                            startTime = `&t=${timeMatch[1]}`;
                        }
                        embedUrl = `https://player.bilibili.com/player.html?bvid=${bvid}&page=${page}${startTime}`;
                        iframe.setAttribute('scrolling', 'no');
                        iframe.setAttribute('border', '0');
                        iframe.setAttribute('frameborder', 'no');
                        iframe.setAttribute('framespacing', '0');
                        iframe.setAttribute('allowfullscreen', 'true');
                        iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
                    }
                }
                // 处理单独的BV号
                else if (processedSrc.match(/^(BV[\w]+)(:\d+)?$/)) {
                    const bvMatch = processedSrc.match(/^(BV[\w]+)(:\d+)?$/);
                    if (bvMatch && bvMatch[1]) {
                        const bvid = bvMatch[1];
                        const timePart = bvMatch[2] || '';
                        const startTime = timePart ? `&t=${timePart.substring(1)}` : '';
                        embedUrl = `https://player.bilibili.com/player.html?bvid=${bvid}&page=1${startTime}`;
                        iframe.setAttribute('scrolling', 'no');
                        iframe.setAttribute('border', '0');
                        iframe.setAttribute('frameborder', 'no');
                        iframe.setAttribute('framespacing', '0');
                        iframe.setAttribute('allowfullscreen', 'true');
                        iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
                    }
                }
                
                iframe.src = embedUrl;
                videoWrapper.appendChild(iframe);
            }
            
            // 创建加载消息
            const loadingMessage = document.createElement('div');
            loadingMessage.className = 'video-loading';
            loadingMessage.textContent = '正在加载网络视频...';
            videoWrapper.appendChild(loadingMessage);
            
            // 保存iframe引用到state
            state.onlineVideoIframe = iframe;
            
            // 网络视频加载完成后的处理
            const handleIframeLoaded = () => {
                loadingMessage.remove();
                // 为网络视频创建自定义控制界面
                this.createCustomControls(state, null, videoWrapper, true);
                // 设置键盘快捷键
                this.setupKeyboardShortcuts(state);
            };
            
            // 添加iframe加载事件监听
            if (iframe.contentDocument && iframe.contentDocument.readyState === 'complete') {
                handleIframeLoaded();
            } else {
                iframe.addEventListener('load', handleIframeLoaded);
            }
            
            mediaContainer.appendChild(videoWrapper);
            state.videoElement = null;
            

        } else {
            const videoWrapper = document.createElement('div');
            videoWrapper.className = 'video-wrapper';
            
            const videoElement = document.createElement('video');
            videoElement.className = 'video-player';
            videoElement.controls = false;
            videoElement.autoplay = this.settings.videoAutoPlay || false;
            videoElement.loop = this.settings.videoLoop || false;
            videoElement.volume = this.settings.videoVolume || 0.8;
            videoElement.playbackRate = this.settings.playbackSpeed || 1.0;
            // 库外文件：通过 fs 读取为 blob URL 再播放
            let finalVideoSrc = videoSrc;
            if (this.isExternalFile(videoSrc)) {
                const blobUrl = await this.loadExternalFileAsBlobUrl(videoSrc);
                if (blobUrl) finalVideoSrc = blobUrl;
            }
            videoElement.src = finalVideoSrc;
            
            // 杂志封面页（播放前显示，点击 PLAY 后隐藏）
            const cover = document.createElement('div');
            cover.className = 'video-cover';
            
            const coverKicker = document.createElement('div');
            coverKicker.className = 'cover-kicker';
            coverKicker.textContent = 'VIDEO ESSAY';
            
            const coverTitle = document.createElement('div');
            coverTitle.className = 'cover-title';
            coverTitle.textContent = this.getDocumentTitle(state) || 'VIDEO';
            
            const coverRule = document.createElement('div');
            coverRule.className = 'cover-rule';
            
            const coverSub = document.createElement('div');
            coverSub.className = 'cover-sub';
            coverSub.textContent = mediaItem?.alt || '点击播放';
            
            const coverPlay = document.createElement('div');
            coverPlay.className = 'cover-play';
            coverPlay.textContent = '▶  PLAY';
            
            cover.appendChild(coverKicker);
            cover.appendChild(coverTitle);
            cover.appendChild(coverRule);
            cover.appendChild(coverSub);
            cover.appendChild(coverPlay);
            
            const hideCover = () => {
                if (cover.parentNode) cover.remove();
            };
            
            // 点击封面 → 播放并隐藏封面
            cover.addEventListener('click', () => {
                hideCover();
                videoElement.play().catch(() => {});
            });
            
            // 自动播放或用户通过控制条播放时也隐藏封面
            videoElement.addEventListener('play', hideCover);
            
            const loadingMessage = document.createElement('div');
            loadingMessage.className = 'video-loading';
            loadingMessage.textContent = '正在加载视频...';
            
            const handleLoadedData = () => {
                loadingMessage.remove();
                this.createCustomControls(state, videoElement, videoWrapper);
                this.setupKeyboardShortcuts(state);
                
                if (this.settings.showVideoStats) {
                    this.showVideoStats(state, videoElement);
                }
                

            };
            
            videoElement.addEventListener('loadeddata', handleLoadedData);
            
            if (videoElement.readyState >= 3) {
                handleLoadedData();
            }
            
            // 添加timeupdate事件监听，实现范围循环逻辑
            videoElement.addEventListener('timeupdate', () => {
                if (state.isRangeLoop && state.loopEnd > state.loopStart) {
                    if (videoElement.currentTime >= state.loopEnd) {
                        videoElement.currentTime = state.loopStart;
                    }
                }
            });
            
            // 添加右键菜单功能
            videoElement.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.showVideoContextMenu(e, state, videoElement);
            });
            
            videoElement.addEventListener('error', (e) => {
                loadingMessage.textContent = '视频加载失败';
                loadingMessage.style.color = '#ff6b6b';
                console.error('视频加载错误:', e);
                hideCover();
                new Notice('视频加载失败，请检查视频链接');
            });

            videoWrapper.appendChild(loadingMessage);
            videoWrapper.appendChild(videoElement);
            videoWrapper.appendChild(cover);
            mediaContainer.appendChild(videoWrapper);
            
            state.videoElement = videoElement;
            
            if (this.settings.videoAutoPlay) {
                setTimeout(() => {
                    videoElement.play().catch(e => {
                        console.log('自动播放被阻止:', e);
                    });
                }, 500);
            }
        }
    }

    async loadImage(state, imageSrc, altText) {
        if (!state?.domRefs?.mediaContainer) return;
        
        const mediaContainer = state.domRefs.mediaContainer;
        
        const imgContainer = document.createElement('div');
        imgContainer.className = 'image-container';

        const img = document.createElement('img');
        img.className = 'media-image';
        if (altText) {
            img.alt = altText;
            img.title = altText;
        }

        const loadingMessage = document.createElement('div');
        loadingMessage.className = 'image-loading';
        loadingMessage.textContent = '正在加载图片...';

        img.addEventListener('load', () => {
            loadingMessage.remove();
        });

        img.addEventListener('error', (e) => {
            loadingMessage.textContent = '图片加载失败';
            loadingMessage.style.color = '#ff6b6b';
            console.error('图片加载错误:', e);
            new Notice('图片加载失败，请检查图片链接');
        });

        imgContainer.appendChild(loadingMessage);
        imgContainer.appendChild(img);
        mediaContainer.appendChild(imgContainer);

        // 库外文件：通过 fs 读取为 blob URL 再显示
        let finalSrc = imageSrc;
        if (this.isExternalFile(imageSrc)) {
            const blobUrl = await this.loadExternalFileAsBlobUrl(imageSrc);
            if (blobUrl) {
                finalSrc = blobUrl;
            } else {
                loadingMessage.textContent = '图片加载失败（无法读取库外文件）';
                loadingMessage.style.color = '#ff6b6b';
            }
        }
        img.src = finalSrc;
    }

    showNoMediaMessage(state) {
        if (!state?.domRefs?.mediaContainer) return;
        
        const mediaContainer = state.domRefs.mediaContainer;
        
        const noMediaMessage = document.createElement('div');
        noMediaMessage.className = 'no-media-message';
        noMediaMessage.innerHTML = `
            <div style="text-align: center; color: var(--text-muted); padding: 40px;">
                <div style="font-size: 48px; margin-bottom: 20px;">🎬</div>
                <div style="font-size: 18px; margin-bottom: 10px;">未找到媒体内容</div>
                <div style="font-size: 14px; opacity: 0.7; margin-bottom: 20px;">文档中没有找到视频或图片</div>
                <button class="retry-media-btn">重新提取媒体</button>
            </div>
        `;
        
        noMediaMessage.querySelector('.retry-media-btn').addEventListener('click', () => {
            this.extractMediaFromCurrentDocument();
        });
        
        mediaContainer.appendChild(noMediaMessage);
    }

    // ======================== 编辑器功能 ========================    
    // 初始化编辑器
    

    
    // 尝试初始化CodeMirror（可选增强）

    
    // 显示编辑模式
    showEditorMode(state) {
        console.log('显示编辑模式，状态:', state);
        
        if (!state) return;
        
        // 使用Obsidian的内置模式切换（实时阅览）
        const activeView = state.originalView;
        if (activeView) {
            activeView.setMode(MarkdownView.MODE_PREVIEW);
        }
        
        // 更新文档列的类名
        if (state.domRefs?.documentColumn) {
            const documentColumn = state.domRefs.documentColumn;
            documentColumn.classList.remove('preview-mode');
            documentColumn.classList.add('edit-mode');
        }
        
        // 更新状态
        state.editorMode = 'edit';
        
        // 绑定滚动联动（基于 CodeMirror 行坐标）
        this.setupLivePreviewScrollSync(state);
        
        console.log('编辑模式显示完成');
    }
    
    // 刷新编辑器
    refreshEditor(state) {
        console.log('刷新编辑器');
        
        if (state.cmEditor) {
            state.cmEditor.refresh();
            console.log('CodeMirror刷新完成');
        } else if (state.domRefs.embeddedEditor) {
            const textarea = state.domRefs.embeddedEditor;
            textarea.style.height = 'auto';
            textarea.style.height = textarea.scrollHeight + 'px';
            console.log('Textarea刷新完成');
        }
        
        // 强制重新计算布局
        setTimeout(() => {
            if (state.domRefs.editorContainer) {
                const editorContainer = state.domRefs.editorContainer;
                editorContainer.style.display = 'none';
                setTimeout(() => {
                    editorContainer.style.display = 'flex';
                }, 10);
            }
        }, 50);
    }
    
    // 更新光标位置
    updateCursorPosition(state, textarea) {
        if (!state.domRefs.cursorPos) return;
        
        const text = textarea.value;
        const cursorPos = textarea.selectionStart;
        const lines = text.substring(0, cursorPos).split('\n');
        const line = lines.length;
        const ch = lines[lines.length - 1].length + 1;
        
        state.domRefs.cursorPos.textContent = `行:${line} 列:${ch}`;
    }
    
    // 处理编辑器键盘事件
    handleEditorKeydown(state, textarea, e) {
        // Ctrl+S 保存
        if ((e.ctrlKey || e.metaKey) && e.key === 's') {
            e.preventDefault();
            this.saveCurrentDocument();
            return;
        }
        
        // 粗体 (Ctrl+B)
        if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
            e.preventDefault();
            this.wrapSelectionTextarea(textarea, '**', '**');
            return;
        }
        
        // 斜体 (Ctrl+I)
        if ((e.ctrlKey || e.metaKey) && e.key === 'i') {
            e.preventDefault();
            this.wrapSelectionTextarea(textarea, '*', '*');
            return;
        }
        
        // 链接 (Ctrl+K)
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            this.wrapSelectionTextarea(textarea, '[', '](https://)');
            return;
        }
    }
    
    // 加载编辑器内容
    loadEditorContent(state) {
        console.log('加载编辑器内容');
        
        if (!state?.domRefs?.editorContainer) {
            console.error('编辑器容器不存在');
            return;
        }
        
        // 获取编辑器区域
        const editorArea = state.domRefs.editorArea;
        if (!editorArea) {
            console.error('编辑器区域不存在');
            return;
        }
        
        console.log('加载编辑器内容，字符数:', state.editorContent?.length || 0);
        
        // 1. 如果存在CodeMirror实例，直接更新并返回
        if (state.cmEditor) {
            console.log('CodeMirror已存在，更新内容');
            const currentVal = state.cmEditor.getValue();
            if (currentVal !== (state.editorContent || '')) {
                state.cmEditor.setValue(state.editorContent || '');
            }
            state.cmEditor.refresh();
            return;
        }

        // 2. 如果存在普通Textarea实例，直接更新并返回
        const existingTextarea = editorArea.querySelector('textarea');
        if (existingTextarea) {
            console.log('Textarea已存在，更新内容');
            if (existingTextarea.value !== (state.editorContent || '')) {
                existingTextarea.value = state.editorContent || '';
            }
            // 确保有事件监听
            if (!existingTextarea.dataset.eventsAdded) {
                this.initEditorFunctionality(state, existingTextarea);
            }
            return;
        }
        
        // 3. 只有在以上都不存在时才重建编辑器
        console.log('重建编辑器');
        
        // 清空编辑器区域
        editorArea.innerHTML = '';
        
        // 创建textarea
        const textarea = document.createElement('textarea');
        textarea.className = 'embedded-editor';
        textarea.value = state.editorContent || '';
        textarea.style.width = '100%';
        textarea.style.height = '100%';
        textarea.style.minHeight = '200px';
        textarea.style.display = 'block';
        
        if (this.settings.enableSpellCheck) {
            textarea.spellcheck = true;
        }
        
        // 添加编辑器
        editorArea.appendChild(textarea);
        
        // 初始化编辑器功能
        this.initEditorFunctionality(state, textarea);
        
        console.log('编辑器内容加载完成');
    }
    

    
    // 保存当前文档
    async saveCurrentDocument(state = null) {
        console.log('=== 进入 saveCurrentDocument 函数 ===');
        
        // 确保有state对象
        if (!state) {
            state = this.getCurrentViewState();
        }
        
        if (!state) {
            console.error('无法获取当前视图状态');
            return;
        }
        
        // 直接使用state中保存的原始文件路径，避免依赖当前活动文件
        if (!state.currentFile) {
            console.error('无法获取原始文件路径，state.currentFile为空');
            new Notice('无法获取原始文档路径');
            return;
        }
        
        console.log('原始文件路径:', state.currentFile);
        
        // 通过文件路径获取文件对象
        const file = this.app.vault.getFileByPath(state.currentFile);
        if (!file) {
            console.error('无法通过路径获取文件对象:', state.currentFile);
            new Notice('无法获取原始文档');
            return;
        }
        
        console.log('获取到的文件对象:', file);
        
        // 直接从编辑器获取最新内容，不管编辑器类型
        let latestContent = '';
        
        // 优先从当前视图的Obsidian编辑器获取内容（实时阅览模式下媒体行已在原文位置）
        if (state.originalView?.editor) {
            console.log('从 Obsidian 编辑器获取内容');
            latestContent = state.originalView.editor.getValue();
        }
        // 其次从CodeMirror编辑器获取内容
        else if (state.cmEditor) {
            console.log('从 CodeMirror 编辑器获取内容');
            latestContent = state.cmEditor.getValue();
        }
        // 其次从普通textarea编辑器获取内容
        else if (state.domRefs?.embeddedEditor) {
            console.log('从普通textarea编辑器获取内容');
            latestContent = state.domRefs.embeddedEditor.value;
        }
        // 最后从state.editorContent获取内容
        else {
            console.log('从state.editorContent获取内容');
            latestContent = state.editorContent || '';
        }
        
        console.log('获取到的最新编辑器内容长度:', latestContent.length);
        console.log('最新编辑器内容前100字符:', latestContent.substring(0, 100) + '...');
        console.log('最新编辑器内容后100字符:', latestContent.substring(Math.max(0, latestContent.length - 100)) + '...');
        
        // 更新state中的内容状态，确保所有状态一致
        state.editorContent = latestContent;
        state.documentContent = latestContent;
        
        try {
            // 构建完整的文档内容
            let finalContent = '';
            
            // 使用Obsidian内置编辑器时，其内容已是完整文档（媒体行保留在原位），无需重新拼接媒体行
            if (!state.originalView?.editor && state.mediaContent && state.mediaContent.length > 0) {
                // 旧编辑器路径：媒体行 + 编辑器内容
                console.log('添加媒体行，数量:', state.mediaContent.length);
                state.mediaContent.forEach(media => {
                    if (media.originalLine) {
                        finalContent += media.originalLine + '\n';
                    }
                });
                // 添加空行分隔媒体和文档内容
                finalContent += '\n';
            }
            
            // 添加编辑器内容
            finalContent += latestContent;
            
            console.log('最终保存内容长度:', finalContent.length);
            console.log('最终保存内容前100字符:', finalContent.substring(0, 100) + '...');
            console.log('最终保存内容后100字符:', finalContent.substring(Math.max(0, finalContent.length - 100)) + '...');
            
            // 保存到原始文件
            console.log('准备保存到原始文件:', file.path);
            await this.app.vault.modify(file, finalContent.trim());
            console.log('文件保存成功!');
            
            // 更新状态
            state.isDirty = false;
            state.lastSavedContent = latestContent;
            
            // 更新状态栏
            if (state.domRefs?.saveStatus) {
                state.domRefs.saveStatus.textContent = '已保存';
                state.domRefs.saveStatus.style.color = 'var(--text-success)';
            }
            
            // 显示保存成功提示
            new Notice('文档已保存');
            console.log('=== 退出 saveCurrentDocument 函数 - 成功 ===');
            
        } catch (error) {
            console.error('=== 退出 saveCurrentDocument 函数 - 失败 ===');
            console.error('保存文档失败:', error);
            console.error('错误堆栈:', error.stack);
            new Notice('保存失败: ' + error.message);
            
            if (state.domRefs?.saveStatus) {
                state.domRefs.saveStatus.textContent = '保存失败';
                state.domRefs.saveStatus.style.color = 'var(--text-error)';
            }
        }
    }
    
    // 撤销编辑
    undoEdit() {
        const state = this.getCurrentViewState();
        if (!state || !state.cmEditor) return;
        
        state.cmEditor.undo();
    }
    
    // 重做编辑
    redoEdit() {
        const state = this.getCurrentViewState();
        if (!state || !state.cmEditor) return;
        
        state.cmEditor.redo();
    }
    
    // 格式化文本
    formatText(type) {
        const state = this.getCurrentViewState();
        if (!state) return;
        
        if (state.cmEditor) {
            // CodeMirror编辑器
            switch (type) {
                case 'bold':
                    this.wrapSelection(state.cmEditor, '**', '**');
                    break;
                case 'italic':
                    this.wrapSelection(state.cmEditor, '*', '*');
                    break;
                case 'link':
                    this.insertLink(state.cmEditor);
                    break;
                case 'image':
                    this.wrapSelection(state.cmEditor, '![', '](图片链接)');
                    break;
                case 'checklist':
                    this.insertChecklist(state.cmEditor);
                    break;
                case 'code':
                    this.wrapSelection(state.cmEditor, '```\n', '\n```');
                    break;
                case 'quote':
                    const selection = state.cmEditor.getSelection();
                    if (selection) {
                        const lines = selection.split('\n');
                        const quoted = lines.map(line => '> ' + line).join('\n');
                        state.cmEditor.replaceSelection(quoted);
                    } else {
                        state.cmEditor.replaceSelection('> ');
                    }
                    break;
                case 'ul':
                    this.insertList(state.cmEditor, '- ');
                    break;
                case 'ol':
                    this.insertList(state.cmEditor, '1. ');
                    break;
            }
        } else {
            // textarea编辑器
            const textarea = state.domRefs.editorContainer?.querySelector('.editor-content textarea');
            if (!textarea) return;
            
            switch (type) {
                case 'bold':
                    this.wrapSelectionTextarea(textarea, '**', '**');
                    break;
                case 'italic':
                    this.wrapSelectionTextarea(textarea, '*', '*');
                    break;
                case 'link':
                    this.wrapSelectionTextarea(textarea, '[', '](https://example.com)');
                    break;
                case 'image':
                    this.wrapSelectionTextarea(textarea, '![', '](图片链接)');
                    break;
                case 'checklist':
                    this.insertChecklistTextarea(textarea);
                    break;
                case 'code':
                    this.wrapSelectionTextarea(textarea, '```\n', '\n```');
                    break;
                case 'quote':
                    const start = textarea.selectionStart;
                    const end = textarea.selectionEnd;
                    const selectedText = textarea.value.substring(start, end);
                    
                    if (selectedText) {
                        const lines = selectedText.split('\n');
                        const quoted = lines.map(line => '> ' + line).join('\n');
                        textarea.setRangeText(quoted, start, end, 'end');
                        textarea.selectionStart = start;
                        textarea.selectionEnd = start + quoted.length;
                    } else {
                        const cursorPos = textarea.selectionStart;
                        textarea.setRangeText('> ', cursorPos, cursorPos, 'end');
                        textarea.selectionStart = cursorPos + 2;
                        textarea.selectionEnd = cursorPos + 2;
                    }
                    break;
            }
            textarea.focus();
        }
    }
    
    // 插入待办事项列表
    insertChecklist(cmEditor) {
        const selection = cmEditor.getSelection();
        if (selection) {
            const lines = selection.split('\n');
            const checklist = lines.map(line => `- [ ] ${line}`).join('\n');
            cmEditor.replaceSelection(checklist);
        } else {
            cmEditor.replaceSelection('- [ ] ');
        }
        cmEditor.focus();
    }
    
    insertChecklistTextarea(textarea) {
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const selectedText = textarea.value.substring(start, end);
        
        if (selectedText) {
            const lines = selectedText.split('\n');
            const checklist = lines.map(line => `- [ ] ${line}`).join('\n');
            textarea.setRangeText(checklist, start, end, 'end');
            textarea.selectionStart = start;
            textarea.selectionEnd = start + checklist.length;
        } else {
            const cursorPos = textarea.selectionStart;
            textarea.setRangeText('- [ ] ', cursorPos, cursorPos, 'end');
            textarea.selectionStart = cursorPos + 6;
            textarea.selectionEnd = cursorPos + 6;
        }
    }
    
    // 插入列表
    insertList(cmEditor, prefix) {
        const selection = cmEditor.getSelection();
        if (selection) {
            const lines = selection.split('\n');
            let numberedList = '';
            let counter = 1;
            
            for (let i = 0; i < lines.length; i++) {
                if (prefix === '1. ') {
                    numberedList += `${counter}. ${lines[i]}`;
                    counter++;
                } else {
                    numberedList += `${prefix}${lines[i]}`;
                }
                if (i < lines.length - 1) {
                    numberedList += '\n';
                }
            }
            
            cmEditor.replaceSelection(numberedList);
        } else {
            cmEditor.replaceSelection(prefix);
        }
        cmEditor.focus();
    }
    
    // 更新编辑器状态
    updateEditorStatus(state) {
        if (!state.domRefs.saveStatus) return;
        
        state.domRefs.saveStatus.textContent = state.isDirty ? '未保存' : '已保存';
        state.domRefs.saveStatus.style.color = state.isDirty ? 'var(--text-error)' : 'var(--text-success)';
    }
    
    // 更新字数统计
    updateWordCount(state) {
        if (!state.domRefs.wordCount || !state.domRefs.charCount || !state.domRefs.lineCount) return;
        
        const text = state.editorContent;
        
        // 计算字数（中文字符+英文单词）
        const chineseChars = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
        const englishWords = (text.match(/\b[a-zA-Z]+\b/g) || []).length;
        const wordCount = chineseChars + englishWords;
        
        // 字符数
        const charCount = text.length;
        
        // 行数
        const lineCount = text.split('\n').length;
        
        state.domRefs.wordCount.textContent = `字数: ${wordCount}`;
        state.domRefs.charCount.textContent = `字符: ${charCount}`;
        state.domRefs.lineCount.textContent = `行数: ${lineCount}`;
    }
    

    
    // 插入截图到文档
    insertScreenshotToDocument(state, screenshotInfo) {
        const activeView = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!activeView) {
            new Notice('请先打开文档');
            return;
        }
        
        const editor = activeView.editor;
        
        // 添加可点击的时间戳到markdown链接
        // 使用HTML注释保存原始秒数，用于跳转
        const videoTimeInSeconds = state.videoElement.currentTime;
        const formattedTime = this.formatTime(videoTimeInSeconds);
        const markdownLink = `![${screenshotInfo.altText || '视频截图'}](${screenshotInfo.filePath}) [${formattedTime}](#t${videoTimeInSeconds.toFixed(3)})`;
        
        if (this.settings.screenshotAutoInsert) {
            // 插入到当前光标位置
            const cursor = editor.getCursor();
            editor.replaceRange(markdownLink + '\n', cursor);
            new Notice('截图已插入到文档');
        } else {
            // 复制到剪贴板
            navigator.clipboard.writeText(markdownLink).then(() => {
                new Notice('截图链接已复制到剪贴板');
            });
        }
    }
    

    
    // 重命名截图
    async renameScreenshot(state, screenshotInfo) {
        const newName = prompt('请输入新的文件名（带扩展名）:', screenshotInfo.fileName);
        
        if (!newName || newName.trim() === '') return;
        
        const oldPath = screenshotInfo.filePath;
        const newPath = oldPath.replace(/[^\/]+$/, newName.trim());
        
        try {
            await this.app.vault.adapter.rename(oldPath, newPath);
            
            // 更新状态
            const screenshot = state.screenshots.find(s => s.filePath === oldPath);
            if (screenshot) {
                screenshot.filePath = newPath;
                screenshot.fileName = newName.trim();
                
                // 更新DOM
                const card = state.domRefs.galleryThumbnails.querySelector(`[data-timestamp="${screenshotInfo.timestamp}"]`);
                if (card) {
                    const filenameEl = card.querySelector('.screenshot-filename');
                    if (filenameEl) {
                        filenameEl.textContent = newName.trim();
                    }
                }
                
                // 保存到存储
                await this.saveScreenshotsToStorage(state);
                
                new Notice('截图已重命名');
            }
        } catch (error) {
            console.error('重命名截图失败:', error);
            new Notice('重命名失败: ' + error.message);
        }
    }
    
    // 从路径提取时间戳
    extractTimestampFromPath(filePath) {
        const match = filePath.match(/截图_(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2})/);
        return match ? match[1] : null;
    }
    
    // 保存截图到本地存储
    async saveScreenshotsToStorage(state) {
        try {
            const data = await this.loadData() || {};
            data.screenshots = data.screenshots || {};
            data.screenshots[state.currentFile] = state.screenshots;
            await this.saveData(data);
        } catch (error) {
            console.error('保存截图数据失败:', error);
        }
    }
    
    // 从本地存储加载截图
    async loadScreenshotsFromStorage(state) {
        try {
            const data = await this.loadData();
            if (data?.screenshots?.[state.currentFile]) {
                state.screenshots = data.screenshots[state.currentFile];
                return true;
            }
        } catch (error) {
            console.error('加载截图数据失败:', error);
        }
        return false;
    }
    
    // 显示确认对话框
    async showConfirmationDialog(title, message) {
        return new Promise((resolve) => {
            const modal = document.createElement('div');
            modal.className = 'screenshot-confirm-modal';
            modal.style.position = 'fixed';
            modal.style.top = '0';
            modal.style.left = '0';
            modal.style.width = '100%';
            modal.style.height = '100%';
            modal.style.background = 'rgba(0,0,0,0.5)';
            modal.style.zIndex = '9999';
            modal.style.display = 'flex';
            modal.style.justifyContent = 'center';
            modal.style.alignItems = 'center';
            
            const dialog = document.createElement('div');
            dialog.style.background = 'var(--background-primary)';
            dialog.style.padding = '20px';
            dialog.style.borderRadius = '8px';
            dialog.style.boxShadow = '0 4px 20px rgba(0,0,0,0.3)';
            dialog.style.maxWidth = '400px';
            dialog.style.width = '90%';
            
            const titleEl = document.createElement('h3');
            titleEl.textContent = title;
            titleEl.style.marginTop = '0';
            
            const messageEl = document.createElement('div');
            messageEl.textContent = message;
            messageEl.style.margin = '15px 0';
            messageEl.style.whiteSpace = 'pre-wrap';
            
            const buttons = document.createElement('div');
            buttons.style.display = 'flex';
            buttons.style.justifyContent = 'flex-end';
            buttons.style.gap = '10px';
            
            const cancelBtn = document.createElement('button');
            cancelBtn.textContent = '取消';
            cancelBtn.className = 'modal-cancel-btn';
            cancelBtn.addEventListener('click', () => {
                modal.remove();
                resolve(false);
            });
            
            const confirmBtn = document.createElement('button');
            confirmBtn.textContent = '确认';
            confirmBtn.className = 'modal-confirm-btn';
            confirmBtn.addEventListener('click', () => {
                modal.remove();
                resolve(true);
            });
            
            buttons.appendChild(cancelBtn);
            buttons.appendChild(confirmBtn);
            
            dialog.appendChild(titleEl);
            dialog.appendChild(messageEl);
            dialog.appendChild(buttons);
            modal.appendChild(dialog);
            
            document.body.appendChild(modal);
        });
    }

    togglePictureInPicture(state) {
        if (!state?.videoElement) {
            state = this.getCurrentViewState();
            if (!state?.videoElement) return;
        }
        
        const video = state.videoElement;
        if (document.pictureInPictureElement) {
            document.exitPictureInPicture();
        } else if (document.pictureInPictureEnabled) {
            video.requestPictureInPicture();
        }
    }

    async takeVideoScreenshot(state) {
        if (!state?.videoElement) {
            state = this.getCurrentViewState();
            if (!state?.videoElement) return;
        }
        
        if (!this.settings.screenshotEnabled) {
            new Notice('截图功能已禁用，请在设置中启用');
            return;
        }
        
        const video = state.videoElement;
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        try {
            canvas.toBlob(async (blob) => {
                const activeView = this.app.workspace.getActiveViewOfType(MarkdownView);
                if (!activeView || !activeView.file) {
                    new Notice('无法获取当前文档');
                    return;
                }
                
                const currentFile = activeView.file;
                const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
                const fileName = `截图_${timestamp}.png`;
                const screenshotFolder = this.settings.screenshotFolder || '视频截图';
                const folderPath = `${screenshotFolder}/${fileName}`;
                
                try {
                    // 确保文件夹存在
                    const folderExists = await this.app.vault.adapter.exists(screenshotFolder);
                    if (!folderExists) {
                        await this.app.vault.createFolder(screenshotFolder);
                    }
                    
                    // 保存截图文件
                    const arrayBuffer = await blob.arrayBuffer();
                    await this.app.vault.createBinary(folderPath, arrayBuffer);
                    
                    // 创建截图信息对象
                    const screenshotInfo = {
                        filePath: folderPath,
                        fileName: fileName,
                        timestamp: timestamp,
                        videoTime: this.formatTime(video.currentTime),
                        altText: `视频截图 ${this.formatTime(video.currentTime)}`,
                        date: new Date().toISOString()
                    };
                    
                    // 调用插入函数，该函数会根据设置插入到光标位置或复制到剪贴板
                    this.insertScreenshotToDocument(state, screenshotInfo);
                    
                    // 显示截图动画效果
                    this.showScreenshotFlash(state);
                    
                } catch (error) {
                    console.error('保存截图失败:', error);
                    new Notice('保存截图失败: ' + error.message);
                }
            }, 'image/png');
        } catch (error) {
            console.error('截图失败:', error);
            new Notice('截图失败: ' + error.message);
        }
    }
    
    // 显示截图闪光效果
    showScreenshotFlash(state) {
        if (!state?.videoElement) return;
        
        const flash = document.createElement('div');
        flash.className = 'screenshot-flash';
        flash.style.position = 'absolute';
        flash.style.top = '0';
        flash.style.left = '0';
        flash.style.width = '100%';
        flash.style.height = '100%';
        flash.style.background = 'rgba(255, 255, 255, 0.8)';
        flash.style.zIndex = '100';
        flash.style.pointerEvents = 'none';
        flash.style.opacity = '0';
        flash.style.transition = 'opacity 0.3s ease';
        
        state.videoElement.parentElement.appendChild(flash);
        
        // 触发动画
        setTimeout(() => {
            flash.style.opacity = '1';
        }, 10);
        
        setTimeout(() => {
            flash.style.opacity = '0';
            setTimeout(() => {
                flash.remove();
            }, 300);
        }, 200);
    }

    adjustPlaybackSpeed(increment) {
        const state = this.getCurrentViewState();
        if (!state?.videoElement) return;
        
        const video = state.videoElement;
        let newSpeed = video.playbackRate + increment;
        newSpeed = Math.max(0.25, Math.min(4.0, newSpeed));
        video.playbackRate = newSpeed;
        
        this.settings.playbackSpeed = newSpeed;
        this.saveSettings();
        
        if (state.customControls?.speedBtn) {
            state.customControls.speedBtn.textContent = `${newSpeed.toFixed(2)}x`;
        }
        
        new Notice(`播放速度: ${newSpeed.toFixed(2)}x`);
    }

    toggleLoop(state) {
        if (!state?.videoElement) {
            state = this.getCurrentViewState();
            if (!state?.videoElement) return;
        }
        
        const video = state.videoElement;
        
        if (state.isRangeLoop) {
            // 从范围循环切换到普通循环
            state.isRangeLoop = false;
            video.loop = true;
            
            this.settings.videoLoop = true;
            this.saveSettings();
            
            if (state.customControls?.loopBtn) {
                state.customControls.loopBtn.textContent = 'LOOP';
                state.customControls.loopBtn.style.opacity = '1';
            }
            
            new Notice('已切换到普通循环模式');
        } else {
            // 从普通循环切换到范围循环
            if (state.loopEnd <= state.loopStart) {
                // 如果未设置循环范围，使用当前时间作为起始和结束点
                state.loopStart = 0;
                state.loopEnd = video.duration || 0;
            }
            
            state.isRangeLoop = true;
            video.loop = false;
            
            this.settings.videoLoop = false;
            this.saveSettings();
            
            if (state.customControls?.loopBtn) {
                state.customControls.loopBtn.textContent = 'RANGE';
                state.customControls.loopBtn.style.opacity = '1';
            }
            
            new Notice(`已切换到范围循环模式 [${this.formatTime(state.loopStart)} - ${this.formatTime(state.loopEnd)}]`);
        }
    }
    
    // 设置循环范围的起始点
    setLoopStart(state) {
        if (!state?.videoElement) {
            state = this.getCurrentViewState();
            if (!state?.videoElement) return;
        }
        
        state.loopStart = state.videoElement.currentTime;
        state.isRangeLoop = true;
        
        if (state.loopEnd <= state.loopStart) {
            state.loopEnd = state.videoElement.currentTime;
        }
        
        new Notice(`已设置循环起始点: ${this.formatTime(state.loopStart)}`);
    }
    
    // 设置循环范围的结束点
    setLoopEnd(state) {
        if (!state?.videoElement) {
            state = this.getCurrentViewState();
            if (!state?.videoElement) return;
        }
        
        state.loopEnd = state.videoElement.currentTime;
        state.isRangeLoop = true;
        
        if (state.loopEnd <= state.loopStart) {
            state.loopStart = state.loopEnd;
        }
        
        new Notice(`已设置循环结束点: ${this.formatTime(state.loopEnd)}`);
    }
    
    // 显示视频右键菜单
    showVideoContextMenu(e, state, videoElement) {
        // 移除旧的菜单
        const oldMenu = document.querySelector('.video-context-menu');
        if (oldMenu) {
            oldMenu.remove();
        }
        
        // 创建菜单容器
        const menu = document.createElement('div');
        menu.className = 'video-context-menu';
        menu.style.position = 'fixed';
        menu.style.left = `${e.clientX}px`;
        menu.style.top = `${e.clientY}px`;
        menu.style.background = 'var(--background-primary)';
        menu.style.border = '1px solid var(--background-modifier-border)';
        menu.style.borderRadius = '8px';
        menu.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.2)';
        menu.style.zIndex = '9999';
        menu.style.padding = '4px';
        
        // 添加菜单项
        const menuItems = [
            {
                text: '设置循环起始点',
                onClick: () => {
                    this.setLoopStart(state);
                    menu.remove();
                }
            },
            {
                text: '设置循环结束点',
                onClick: () => {
                    this.setLoopEnd(state);
                    menu.remove();
                }
            },
            {
                text: `当前循环范围: ${this.formatTime(state.loopStart)} - ${this.formatTime(state.loopEnd)}`,
                onClick: null,
                disabled: true
            },
            {
                text: state.isRangeLoop ? '关闭范围循环' : '开启范围循环',
                onClick: () => {
                    if (state.isRangeLoop) {
                        state.isRangeLoop = false;
                        videoElement.loop = this.settings.videoLoop;
                        new Notice('已关闭范围循环');
                    } else {
                        state.isRangeLoop = true;
                        videoElement.loop = false;
                        new Notice(`已开启范围循环 [${this.formatTime(state.loopStart)} - ${this.formatTime(state.loopEnd)}]`);
                    }
                    menu.remove();
                }
            },
            {
                text: '重置循环范围',
                onClick: () => {
                    state.loopStart = 0;
                    state.loopEnd = videoElement.duration || 0;
                    new Notice('已重置循环范围');
                    menu.remove();
                }
            }
        ];
        
        // 添加菜单项到菜单
        menuItems.forEach(item => {
            const menuItem = document.createElement('div');
            menuItem.className = 'video-context-menu-item';
            menuItem.style.padding = '8px 12px';
            menuItem.style.cursor = item.disabled ? 'default' : 'pointer';
            menuItem.style.color = item.disabled ? 'var(--text-muted)' : 'var(--text-normal)';
            menuItem.style.borderRadius = '4px';
            menuItem.style.whiteSpace = 'nowrap';
            menuItem.textContent = item.text;
            
            if (!item.disabled && item.onClick) {
                menuItem.addEventListener('click', item.onClick);
                
                // 添加悬停效果
                menuItem.addEventListener('mouseenter', () => {
                    menuItem.style.background = 'var(--background-hover)';
                });
                
                menuItem.addEventListener('mouseleave', () => {
                    menuItem.style.background = '';
                });
            }
            
            menu.appendChild(menuItem);
        });
        
        // 添加到文档
        document.body.appendChild(menu);
        
        // 点击其他地方关闭菜单
        const closeMenu = () => {
            menu.remove();
            document.removeEventListener('click', closeMenu);
        };
        
        setTimeout(() => {
            document.addEventListener('click', closeMenu);
        }, 10);
    }

    jumpForward(seconds) {
        const state = this.getCurrentViewState();
        if (!state?.videoElement) return;
        
        const video = state.videoElement;
        video.currentTime += seconds;
    }

    jumpBackward(seconds) {
        const state = this.getCurrentViewState();
        if (!state?.videoElement) return;
        
        const video = state.videoElement;
        video.currentTime = Math.max(0, video.currentTime - seconds);
    }

    toggleMute(state) {
        if (!state?.videoElement) {
            state = this.getCurrentViewState();
            if (!state?.videoElement) return;
        }
        
        const video = state.videoElement;
        video.muted = !video.muted;
        
        if (state.customControls?.muteBtn) {
            state.customControls.muteBtn.textContent = video.muted ? 'MUTE' : 'VOL';
        }
    }

    adjustVolume(delta) {
        const state = this.getCurrentViewState();
        if (!state?.videoElement) return;
        
        const video = state.videoElement;
        let newVolume = video.volume + delta;
        newVolume = Math.max(0, Math.min(1, newVolume));
        video.volume = newVolume;
        video.muted = newVolume === 0;
        
        this.settings.videoVolume = newVolume;
        this.saveSettings();
        
        if (state.customControls?.volumeSlider) {
            state.customControls.volumeSlider.value = newVolume * 100;
        }
    }

    setPlaybackSpeed(speed) {
        const state = this.getCurrentViewState();
        if (!state?.videoElement) return;
        
        const video = state.videoElement;
        video.playbackRate = speed;
        this.settings.playbackSpeed = speed;
        this.saveSettings();
        
        if (state.customControls?.speedBtn) {
            state.customControls.speedBtn.textContent = `${speed.toFixed(1)}×`;
        }
        
        new Notice(`播放速度设置为: ${speed.toFixed(2)}x`);
    }

    toggleFullscreen(state) {
        if (!state?.domRefs?.mediaContainer) {
            state = this.getCurrentViewState();
            if (!state?.domRefs?.mediaContainer) return;
        }
        
        const mediaContainer = state.domRefs.mediaContainer;
        if (!document.fullscreenElement) {
            // 进入全屏
            if (state.onlineVideoIframe) {
                // 对于网络视频，尝试先让iframe进入全屏
                const iframe = state.onlineVideoIframe;
                const url = iframe.src.toLowerCase();
                
                // 尝试通过postMessage控制网络视频全屏
                if (url.includes('youtube.com') || url.includes('youtu.be')) {
                    iframe.contentWindow.postMessage('{"event":"command","func":"toggleFullscreen","args":[]}', '*');
                } else if (url.includes('player.bilibili.com')) {
                    iframe.contentWindow.postMessage(JSON.stringify({"cmd":"fullscreen"}), '*');
                }
                
                // 无论postMessage是否成功，都尝试让mediaContainer进入全屏
                setTimeout(() => {
                    if (!document.fullscreenElement) {
                        if (mediaContainer.requestFullscreen) {
                            mediaContainer.requestFullscreen();
                        } else if (mediaContainer.webkitRequestFullscreen) {
                            mediaContainer.webkitRequestFullscreen();
                        } else if (mediaContainer.msRequestFullscreen) {
                            mediaContainer.msRequestFullscreen();
                        }
                    }
                }, 100);
            } else {
                // 本地视频直接让mediaContainer进入全屏
                if (mediaContainer.requestFullscreen) {
                    mediaContainer.requestFullscreen();
                } else if (mediaContainer.webkitRequestFullscreen) {
                    mediaContainer.webkitRequestFullscreen();
                } else if (mediaContainer.msRequestFullscreen) {
                    mediaContainer.msRequestFullscreen();
                }
            }
        } else {
            // 退出全屏
            if (document.exitFullscreen) {
                document.exitFullscreen();
            } else if (document.webkitExitFullscreen) {
                document.webkitExitFullscreen();
            } else if (document.msExitFullscreen) {
                document.msExitFullscreen();
            }
        }
    }

    toggleVideoPlayback(state) {
        if (!state?.videoElement) {
            state = this.getCurrentViewState();
            if (!state?.videoElement) return;
        }
        
        const video = state.videoElement;
        if (video.paused) {
            video.play();
        } else {
            video.pause();
        }
    }

    setupKeyboardShortcuts(state) {
        if (!state || !state.domRefs.container) return;
        
        const container = state.domRefs.container;
        const originalOnKeyDown = container.onkeydown;
        
        container.onkeydown = (e) => {
            if (!this.settings.keyboardShortcuts) {
                if (originalOnKeyDown) return originalOnKeyDown(e);
                return;
            }
            
            const key = e.key.toLowerCase();
            const ctrl = e.ctrlKey || e.metaKey;
            const shift = e.shiftKey;
            
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) {
                return;
            }
            
            switch (key) {
                case ' ':
                case 'k':
                    e.preventDefault();
                    this.toggleVideoPlayback(state);
                    break;
                    
                case 'f':
                    e.preventDefault();
                    this.toggleFullscreen(state);
                    break;
                    
                case 't':
                    if (ctrl) {
                        e.preventDefault();
                        this.togglePictureInPicture(state);
                    }
                    break;
                    
                case 's':
                    if (ctrl) {
                        e.preventDefault();
                        this.takeVideoScreenshot(state);
                    }
                    break;
                    
                case 'l':
                    // L: 切换循环模式
                    e.preventDefault();
                    this.toggleLoop(state);
                    break;
                    
                case 'arrowright':
                    e.preventDefault();
                    this.jumpForward(shift ? this.settings.frameStep * 30 : this.settings.frameStep);
                    break;
                    
                case 'arrowleft':
                    e.preventDefault();
                    this.jumpBackward(shift ? this.settings.frameStep * 30 : this.settings.frameStep);
                    break;
                    
                case 'arrowup':
                    e.preventDefault();
                    this.adjustVolume(0.1);
                    break;
                    
                case 'arrowdown':
                    e.preventDefault();
                    this.adjustVolume(-0.1);
                    break;
                    
                case ']':
                    e.preventDefault();
                    this.adjustPlaybackSpeed(0.25);
                    break;
                    
                case '[':
                    e.preventDefault();
                    this.adjustPlaybackSpeed(-0.25);
                    break;
                    
                case 'm':
                    e.preventDefault();
                    this.toggleMute(state);
                    break;
                    
                case '1':
                case '2':
                case '3':
                case '4':
                case '5':
                case '6':
                case '7':
                case '8':
                case '9':
                    if (ctrl) {
                        e.preventDefault();
                        const speed = parseInt(key);
                        this.setPlaybackSpeed(speed / 2.0);
                    }
                    break;
                    
                case '0':
                    if (ctrl) {
                        e.preventDefault();
                        this.setPlaybackSpeed(1.0);
                    }
                    break;
                    
                // 编辑器快捷键
                case 'e':
                    if (ctrl && shift) {
                        e.preventDefault();
                        this.toggleEditorMode();
                    }
                    break;
            }
            
            if (originalOnKeyDown) return originalOnKeyDown(e);
        };
    }

    createCustomControls(state, videoElement, videoWrapper, isOnlineVideo = false) {
        if (state.customControls?.container) {
            state.customControls.container.remove();
        }
        
        const controlsContainer = document.createElement('div');
        controlsContainer.className = 'custom-video-controls';
        
        const controlsRow = document.createElement('div');
        controlsRow.className = 'controls-bottom';
        
        const leftControls = document.createElement('div');
        leftControls.className = 'controls-left';
        
        const centerControls = document.createElement('div');
        centerControls.className = 'controls-center';
        
        const rightControls = document.createElement('div');
        rightControls.className = 'controls-right';
        
        if (!isOnlineVideo && videoElement) {
            // 本地视频：显示完整的控制界面
            const progressContainer = document.createElement('div');
            progressContainer.className = 'controls-top';
            
            const currentTime = document.createElement('span');
            currentTime.className = 'current-time';
            currentTime.textContent = '00:00';
            
            const progressBar = document.createElement('input');
            progressBar.type = 'range';
            progressBar.className = 'video-progress';
            progressBar.min = 0;
            progressBar.max = 100;
            progressBar.value = 0;
            
            const durationTime = document.createElement('span');
            durationTime.className = 'duration-time';
            durationTime.textContent = '00:00';
            
            // 左侧控制按钮
            const playPauseBtn = document.createElement('button');
            playPauseBtn.className = 'control-btn control-btn-play';
            playPauseBtn.textContent = '▶';
            playPauseBtn.title = '播放/暂停';
            playPauseBtn.addEventListener('click', () => {
                if (videoElement.paused) {
                    videoElement.play();
                    playPauseBtn.textContent = '❚❚';
                } else {
                    videoElement.pause();
                    playPauseBtn.textContent = '▶';
                }
            });
            
            const backwardBtn = document.createElement('button');
            backwardBtn.className = 'control-btn control-btn-frame';
            backwardBtn.textContent = '‹';
            backwardBtn.title = '后退一帧';
            backwardBtn.addEventListener('click', () => {
                this.jumpBackward(this.settings.frameStep);
            });
            
            const forwardBtn = document.createElement('button');
            forwardBtn.className = 'control-btn control-btn-frame';
            forwardBtn.textContent = '›';
            forwardBtn.title = '前进一帧';
            forwardBtn.addEventListener('click', () => {
                this.jumpForward(this.settings.frameStep);
            });
            
            const loopBtn = document.createElement('button');
            loopBtn.className = 'control-btn';
            loopBtn.textContent = 'LOOP';
            loopBtn.title = '循环播放';
            loopBtn.style.opacity = videoElement.loop ? '1' : '0.5';
            loopBtn.addEventListener('click', () => {
                this.toggleLoop(state);
            });
            
            // 中间控制按钮
            const volumeContainer = document.createElement('div');
            volumeContainer.className = 'volume-container';
            
            const muteBtn = document.createElement('button');
            muteBtn.className = 'control-btn';
            muteBtn.textContent = videoElement.muted ? 'MUTE' : 'VOL';
            muteBtn.title = '静音/取消静音';
            muteBtn.addEventListener('click', () => {
                this.toggleMute(state);
            });
            
            const volumeSlider = document.createElement('input');
            volumeSlider.type = 'range';
            volumeSlider.className = 'volume-slider';
            volumeSlider.min = 0;
            volumeSlider.max = 100;
            volumeSlider.value = videoElement.volume * 100;
            
            const speedBtn = document.createElement('button');
            speedBtn.className = 'control-btn';
            speedBtn.textContent = `${videoElement.playbackRate.toFixed(1)}×`;
            speedBtn.title = '播放速度';
            speedBtn.addEventListener('click', () => {
                const speeds = [0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0, 2.5, 3.0, 4.0];
                const currentIndex = speeds.findIndex(s => Math.abs(s - videoElement.playbackRate) < 0.01);
                const nextIndex = (currentIndex + 1) % speeds.length;
                videoElement.playbackRate = speeds[nextIndex];
                speedBtn.textContent = `${speeds[nextIndex].toFixed(1)}×`;
            });
            
            // 右侧控制按钮（仅本地视频显示）
            const screenshotBtn = document.createElement('button');
            screenshotBtn.className = 'control-btn';
            screenshotBtn.textContent = 'SHOT';
            screenshotBtn.title = '截取视频截图';
            screenshotBtn.addEventListener('click', () => {
                this.takeVideoScreenshot(state);
            });
            
            const pipBtn = document.createElement('button');
            pipBtn.className = 'control-btn';
            pipBtn.textContent = 'PiP';
            pipBtn.title = '画中画模式';
            pipBtn.addEventListener('click', () => {
                this.togglePictureInPicture(state);
            });
            
            const fullscreenBtn = document.createElement('button');
            fullscreenBtn.className = 'control-btn';
            fullscreenBtn.textContent = 'FULL';
            fullscreenBtn.title = '全屏模式';
            fullscreenBtn.addEventListener('click', () => {
                this.toggleFullscreen(state);
            });
            
            leftControls.appendChild(playPauseBtn);
            leftControls.appendChild(backwardBtn);
            leftControls.appendChild(forwardBtn);
            leftControls.appendChild(loopBtn);
            
            volumeContainer.appendChild(muteBtn);
            volumeContainer.appendChild(volumeSlider);
            
            centerControls.appendChild(volumeContainer);
            centerControls.appendChild(speedBtn);
            
            rightControls.appendChild(screenshotBtn);
            rightControls.appendChild(pipBtn);
            rightControls.appendChild(fullscreenBtn);
            
            progressContainer.appendChild(currentTime);
            progressContainer.appendChild(progressBar);
            progressContainer.appendChild(durationTime);
            
            controlsContainer.appendChild(progressContainer);
            
            // 本地视频的事件监听
            const updateTimeDisplay = () => {
                const percent = (videoElement.currentTime / videoElement.duration) * 100;
                progressBar.value = percent || 0;
                
                currentTime.textContent = this.formatTime(videoElement.currentTime);
                if (videoElement.duration && !isNaN(videoElement.duration)) {
                    durationTime.textContent = this.formatTime(videoElement.duration);
                }
            };
            
            videoElement.addEventListener('timeupdate', updateTimeDisplay);
            
            videoElement.addEventListener('play', () => {
                playPauseBtn.textContent = '❚❚';
            });

            videoElement.addEventListener('pause', () => {
                playPauseBtn.textContent = '▶';
            });

            videoElement.addEventListener('volumechange', () => {
                volumeSlider.value = videoElement.volume * 100;
                muteBtn.textContent = videoElement.muted ? 'MUTE' : 'VOL';
            });
            
            progressBar.addEventListener('input', (e) => {
                const percent = e.target.value;
                if (videoElement.duration && !isNaN(videoElement.duration)) {
                    videoElement.currentTime = (percent / 100) * videoElement.duration;
                    updateTimeDisplay();
                }
            });
            
            volumeSlider.addEventListener('input', (e) => {
                const value = e.target.value / 100;
                videoElement.volume = value;
                videoElement.muted = value === 0;
                muteBtn.textContent = value === 0 ? 'MUTE' : 'VOL';
            });
            
            // 将所有控制按钮添加到控制行
            controlsRow.appendChild(leftControls);
            const divider1 = document.createElement('div');
            divider1.className = 'controls-divider';
            controlsRow.appendChild(divider1);
            controlsRow.appendChild(centerControls);
            const divider2 = document.createElement('div');
            divider2.className = 'controls-divider';
            controlsRow.appendChild(divider2);
            controlsRow.appendChild(rightControls);
            
            state.customControls = {
                container: controlsContainer,
                playPauseBtn,
                progressBar,
                currentTime,
                durationTime,
                volumeSlider,
                muteBtn,
                speedBtn,
                loopBtn,
                backwardBtn,
                forwardBtn
            };
            
            updateTimeDisplay();
        } else {
            // 网络视频：不显示任何控制按钮
            // 不添加任何按钮到controlsRow
        }
        
        controlsContainer.appendChild(controlsRow);
        videoWrapper.appendChild(controlsContainer);
    }

    formatTime(seconds) {
        if (!seconds || isNaN(seconds)) return '00:00';
        
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = Math.floor(seconds % 60);
        
        if (hours > 0) {
            return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        }
        return `${minutes}:${secs.toString().padStart(2, '0')}`;
    }

    showVideoStats(state, videoElement) {
        const statsContainer = document.createElement('div');
        statsContainer.className = 'video-stats';
        
        state.domRefs.mediaContainer.appendChild(statsContainer);
        state.videoStats = statsContainer;
        
        const updateStats = () => {
            if (!state.videoStats || !videoElement) return;
            
            const stats = [
                `分辨率: ${videoElement.videoWidth}×${videoElement.videoHeight}`,
                `时长: ${this.formatTime(videoElement.duration)}`,
                `速度: ${videoElement.playbackRate.toFixed(2)}x`,
                `音量: ${Math.round(videoElement.volume * 100)}%`,
                `缓冲: ${this.formatBuffered(videoElement)}`
            ];
            
            statsContainer.innerHTML = stats.join('<br>');
        };
        
        const statsInterval = setInterval(updateStats, 1000);
        
        videoElement.addEventListener('pause', () => {
            clearInterval(statsInterval);
        });
        
        videoElement.addEventListener('ended', () => {
            clearInterval(statsInterval);
        });
        
        updateStats();
    }

    formatBuffered(video) {
        if (video.buffered.length > 0) {
            const end = video.buffered.end(video.buffered.length - 1);
            const bufferedSeconds = Math.round(end - video.currentTime);
            return bufferedSeconds > 0 ? `${bufferedSeconds}s` : '0s';
        }
        return '0s';
    }

    createDocumentColumn(state) {
        const column = document.createElement('div');
        column.className = 'document-column';
        
        // 根据当前模式添加类名
        if (state.editorMode === 'edit') {
            column.classList.add('edit-mode');
            column.classList.remove('preview-mode');
        } else {
            column.classList.add('preview-mode');
            column.classList.remove('edit-mode');
        }
        
        // 左右栏固定各占 50%
        const documentWidth = 50;
        column.style.width = `${documentWidth}%`;
        column.style.flex = `0 0 ${documentWidth}%`;
        column.style.display = 'flex';
        column.style.flexDirection = 'column';
        column.style.height = '100%';
        column.style.minHeight = '0';
        column.style.overflow = 'auto';
        column.style.boxSizing = 'border-box';
        
        return column;
    }
    
    // ======================== 双击切换模式功能 ========================
    
    // 设置双击事件监听
    setupDoubleClickHandler(state) {
        if (!state?.domRefs?.documentColumn) return;
        
        const documentColumn = state.domRefs.documentColumn;
        
        // 移除旧的监听器（使用具名函数）
        if (state.doubleClickHandler) {
            documentColumn.removeEventListener('dblclick', state.doubleClickHandler);
        }
        
        // 创建绑定到正确上下文的函数
        state.doubleClickHandler = (e) => {
            console.log('双击事件被触发', e.target, e);
            
            // 确保事件不会冒泡到插件以外的地方
            e.stopPropagation();
            e.stopImmediatePropagation();
            
            // 确保只在插件激活状态下才会响应双击事件
            if (!state.isActive) {
                console.log('插件未激活，跳过双击处理');
                return;
            }
            
            // 简化条件：允许在任何区域双击（除了工具栏和状态栏）
            if (e.target.closest('.editor-toolbar') || 
                e.target.closest('.editor-status-bar') ||
                e.target.closest('.mode-switcher-container')) {
                console.log('双击在工具栏或状态栏，跳过');
                return;
            }
            
            console.log('双击有效，调用 handleDoubleClickModeToggle');
            this.handleDoubleClickModeToggle(state);
        };
        
        // 添加事件监听器
        documentColumn.addEventListener('dblclick', state.doubleClickHandler);
        console.log('双击事件监听器已添加到', documentColumn);
        
        // 添加视觉反馈
        this.addDoubleClickHint(state);
        
        console.log('双击切换模式功能已启用');
    }


    
    // 添加双击提示
    addDoubleClickHint(state) {
        if (!state?.domRefs?.documentColumn) return;
        
        const documentColumn = state.domRefs.documentColumn;
        
        // 创建提示元素
        const hint = document.createElement('div');
        hint.className = 'double-click-hint';
        hint.textContent = '双击切换编辑/预览模式';
        hint.style.position = 'absolute';
        hint.style.bottom = '10px';
        hint.style.right = '10px';
        hint.style.fontSize = '11px';
        hint.style.color = 'var(--text-muted)';
        hint.style.opacity = '0.6';
        hint.style.background = 'var(--background-primary)';
        hint.style.padding = '4px 8px';
        hint.style.borderRadius = '4px';
        hint.style.zIndex = '100';
        hint.style.pointerEvents = 'none';
        hint.style.transition = 'opacity 0.3s ease';
        
        documentColumn.appendChild(hint);
        
        // 鼠标悬停时显示更明显
        documentColumn.addEventListener('mouseenter', () => {
            hint.style.opacity = '0.8';
        });
        
        documentColumn.addEventListener('mouseleave', () => {
            hint.style.opacity = '0.6';
        });
        
        // 保存引用
        state.domRefs.doubleClickHint = hint;
    }
    
    // 显示模式切换动画
    showModeSwitchAnimation(state) {
        if (!state?.domRefs?.documentColumn) return;
        
        const documentColumn = state.domRefs.documentColumn;
        
        // 添加动画类
        documentColumn.classList.add('double-click-animation');
        
        // 创建临时指示器
        const indicator = document.createElement('div');
        indicator.className = 'mode-switch-indicator';
        indicator.textContent = state.editorMode === 'preview' ? '切换到编辑模式' : '切换到预览模式';
        indicator.style.position = 'absolute';
        indicator.style.top = '50%';
        indicator.style.left = '50%';
        indicator.style.transform = 'translate(-50%, -50%)';
        indicator.style.background = 'var(--background-primary)';
        indicator.style.color = 'var(--text-accent)';
        indicator.style.padding = '8px 16px';
        indicator.style.borderRadius = '8px';
        indicator.style.fontSize = '14px';
        indicator.style.fontWeight = '600';
        indicator.style.zIndex = '1000';
        indicator.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.2)';
        indicator.style.pointerEvents = 'none';
        indicator.style.opacity = '0';
        indicator.style.animation = 'fadeInOut 2s ease';
        
        documentColumn.appendChild(indicator);
        
        // 移除动画类
        setTimeout(() => {
            documentColumn.classList.remove('double-click-animation');
        }, 600);
        
        // 移除指示器
        setTimeout(() => {
            indicator.remove();
        }, 2000);
    }
    
    handleDoubleClickModeToggle(state) {
        console.log('handleDoubleClickModeToggle被调用，当前状态:', state);
        
        // 直接调用切换编辑器模式，不使用双击阈值判断
        // 简化逻辑，确保功能正常工作
        console.log('直接切换编辑器模式，当前模式:', state.editorMode);
        this.toggleEditorMode(state);
    }
    
    // 切换编辑器模式
    toggleEditorMode(state = null) {
        // 如果没有传递状态，才获取当前状态
        const currentState = state || this.getCurrentViewState();
        if (!currentState || !currentState.isActive) {
            new Notice('请在视频学习模式中切换');
            return;
        }
        
        const newMode = currentState.editorMode === 'preview' ? 'edit' : 'preview';
        
        this.setEditorMode(currentState, newMode);
        new Notice(`已切换到${newMode === 'preview' ? '预览模式' : '编辑模式'}`);
    }
    
    // 设置编辑器模式
    setEditorMode(state, mode) {
        if (!state) return;
        
        console.log(`设置编辑器模式为: ${mode}, 当前模式: ${state.editorMode}`);
        
        // 如果模式没有变化，直接返回
        if (state.editorMode === mode) {
            console.log('模式未变化，跳过');
            return;
        }
        
        // 更新状态
        state.editorMode = mode;
        
        // 使用Obsidian的内置模式切换
        const activeView = state.originalView;
        if (activeView) {
            console.log('使用Obsidian内置模式切换');
            
            // 保存对当前文档列和原始编辑器容器的引用
            const documentColumn = state.domRefs?.documentColumn;
            const originalEditorContainer = activeView.containerEl.querySelector('.view-content');
            
            if (documentColumn && originalEditorContainer) {
                // 1. 清理文档列：只保留原始编辑器容器
                // 遍历文档列的所有子元素
                const children = Array.from(documentColumn.children);
                children.forEach(child => {
                    // 如果子元素不是原始编辑器容器，就移除它
                    if (child !== originalEditorContainer) {
                        child.remove();
                    }
                });
                
                if (mode === 'edit') {
                    // 编辑模式（实时阅览）：使用Obsidian的内置实时预览编辑器
                    console.log('切换到编辑模式');
                    
                    // 确保原始编辑器容器在文档列中
                    if (originalEditorContainer.parentElement !== documentColumn) {
                        documentColumn.appendChild(originalEditorContainer);
                    }
                    
                    // 确保原始编辑器容器可见
                    originalEditorContainer.style.display = '';
                    
                    // 确保在实时阅览模式
                    activeView.setMode(MarkdownView.MODE_PREVIEW);
                    
                    // 保存对原始编辑器容器的引用
                    state.domRefs.originalContentEl = originalEditorContainer;
                    
                    // 清除预览相关的引用
                    state.domRefs.documentContent = null;
                    
                    // 绑定滚动联动（基于 CodeMirror 行坐标）
                    this.setupLivePreviewScrollSync(state);
                } else {
                    // 预览模式：直接渲染Markdown内容
                    console.log('切换到预览模式');
                    
                    // 确保原始编辑器容器在文档列中
                    if (originalEditorContainer.parentElement !== documentColumn) {
                        documentColumn.appendChild(originalEditorContainer);
                    }
                    
                    // 隐藏原始编辑器容器
                    originalEditorContainer.style.display = 'none';
                    
                    // 确保在预览模式
                    activeView.setMode(MarkdownView.MODE_PREVIEW);
                    
                    // 创建文档内容容器
                    const documentContent = document.createElement('div');
                    documentContent.className = 'document-content';
                    documentContent.style.flex = '1';
                    documentContent.style.height = '100%';
                    documentContent.style.overflowY = 'auto';
                    documentContent.style.overflowX = 'hidden';
                    documentContent.style.boxSizing = 'border-box';
                    documentContent.style.padding = '25px';
                    
                    // 添加到文档列
                    documentColumn.appendChild(documentContent);
                    
                    // 保存对文档内容容器的引用
                    state.domRefs.documentContent = documentContent;
                    
                    // 重新提取媒体并渲染预览内容（含不可见锚点 + 滚动联动）
                    this.refreshPreviewContent(state);
                }
            }
        }
        
        // 更新文档列的类名
        if (state.domRefs?.documentColumn) {
            const documentColumn = state.domRefs.documentColumn;
            if (mode === 'preview') {
                documentColumn.classList.add('preview-mode');
                documentColumn.classList.remove('edit-mode');
            } else {
                documentColumn.classList.add('edit-mode');
                documentColumn.classList.remove('preview-mode');
            }
        }
        
        // 更新设置中的默认模式
        this.settings.editorMode = mode;
        this.saveSettings().catch(err => {
            console.warn('保存编辑器模式设置失败:', err);
        });
        
        // 模式切换后重建杂志页眉/页脚（编辑模式下由 CSS 隐藏）
        this.createArticleChrome(state);
        
        console.log('编辑器模式切换完成');
    }
    
    // 显示预览模式
    showPreviewMode(state) {
        console.log('显示预览模式');
        
        if (!state) return;
        
        // 使用Obsidian的内置模式切换
        const activeView = state.originalView;
        if (activeView) {
            activeView.setMode(MarkdownView.MODE_PREVIEW);
        }
        
        // 更新文档列的类名
        if (state.domRefs?.documentColumn) {
            const documentColumn = state.domRefs.documentColumn;
            documentColumn.classList.remove('edit-mode');
            documentColumn.classList.add('preview-mode');
        }
        
        // 更新状态
        state.editorMode = 'preview';
        
        console.log('预览模式显示完成');
    }
    
    loadDocumentContent(state) {
        // 不再需要手动渲染文档内容，直接使用Obsidian的编辑器
        console.log('loadDocumentContent调用，但已移除以依赖Obsidian编辑器');
    }

    // ======================== 右栏滚动联动切换媒体 ========================

    // 渲染预览模式右侧文档内容（含不可见媒体锚点），并绑定滚动联动
    renderPreviewContent(state) {
        const content = state?.domRefs?.documentContent;
        if (!content) return;
        
        content.innerHTML = '';
        const markdownContent = state.documentContent || '';
        if (markdownContent.trim() !== '') {
            MarkdownRenderer.render(
                this.app,
                markdownContent,
                content,
                state.currentFile,
                this
            );
        }
        
        this.setupPreviewScrollSync(state);
    }
    
    // 重新提取并刷新预览内容（用于从编辑模式切换到预览模式 / 重新提取媒体）
    async refreshPreviewContent(state) {
        const activeView = state?.originalView;
        if (!activeView) return;
        
        let contentToRender = '';
        try {
            contentToRender = activeView.editor.getValue();
        } catch (error) {
            console.error('获取编辑器内容失败:', error);
        }
        
        if (!contentToRender) {
            try {
                contentToRender = await this.app.vault.read(state.currentFile);
            } catch (readError) {
                console.warn('从文件读取内容失败:', readError);
            }
        }
        
        const { mediaContent, documentContent } = this.extractMediaFromMarkdown(contentToRender, state.currentFile);
        state.mediaContent = mediaContent;
        state.documentContent = documentContent;
        if (state.currentMediaIndex >= mediaContent.length) {
            state.currentMediaIndex = Math.max(0, mediaContent.length - 1);
        }
        
        if (state.domRefs?.documentContent) {
            this.renderPreviewContent(state);
        }
        this.loadMediaContent(state);
    }
    
    // 绑定预览模式滚动联动（收集锚点 + 监听滚动 + 初始同步）
    setupPreviewScrollSync(state) {
        this.teardownScrollSync(state);
        
        const content = state?.domRefs?.documentContent;
        if (!content) return;
        
        // 收集媒体锚点：data-media-index → DOM 元素
        const anchors = new Map();
        content.querySelectorAll('.bl-media-anchor').forEach(el => {
            const idx = parseInt(el.dataset.mediaIndex, 10);
            if (!isNaN(idx)) anchors.set(idx, el);
        });
        state.domRefs.mediaAnchors = anchors;
        
        const handler = () => { this.syncMediaWithScroll(state); this.updateArticleSection(state); };
        content.addEventListener('scroll', handler);
        state.domRefs.scrollTarget = content;
        state.domRefs.scrollHandler = handler;
        
        // 初始同步：根据当前滚动位置确定左栏媒体
        state.lastScrollTop = null;
        state.scrollDirection = 'down';
        this.syncMediaWithScroll(state);
        this.updateArticleSection(state);
    }
    
    // 绑定实时预览（编辑）模式滚动联动（基于 CodeMirror 行坐标）
    setupLivePreviewScrollSync(state) {
        this.teardownScrollSync(state);
        
        const cm = state?.originalView?.editor?.cm;
        if (!cm?.scrollDOM) return;
        
        // 进入模式时滚动到文档顶部并刷新编辑器测量，确保从文档开头显示。
        // Obsidian 可能在视图加载完成后异步恢复滚动位置，延迟再置顶并刷新一次兜底。
        cm.scrollDOM.scrollTop = 0;
        if (state.originalView?.editor?.refresh) {
            state.originalView.editor.refresh();
        }
        setTimeout(() => {
            if (state?.isActive && state.originalView?.editor?.cm) {
                state.originalView.editor.cm.scrollDOM.scrollTop = 0;
                state.originalView.editor.refresh?.();
            }
        }, 500);
        
        const handler = () => { this.syncMediaWithScroll(state); };
        cm.scrollDOM.addEventListener('scroll', handler);
        state.domRefs.scrollTarget = cm.scrollDOM;
        state.domRefs.scrollHandler = handler;
        
        // 隐藏编辑模式下的媒体元素（Obsidian实时预览中渲染的媒体占位符）
        this.hideMediaInLivePreview(state);
        
        // 初始同步
        state.lastScrollTop = null;
        state.scrollDirection = 'down';
        this.syncMediaWithScroll(state);
    }
    
    // 移除滚动联动监听
    teardownScrollSync(state) {
        if (!state?.domRefs) return;
        if (state.domRefs.scrollTarget && state.domRefs.scrollHandler) {
            state.domRefs.scrollTarget.removeEventListener('scroll', state.domRefs.scrollHandler);
        }
        state.domRefs.scrollTarget = null;
        state.domRefs.scrollHandler = null;
        state.domRefs.mediaAnchors = null;
        
        // 清理媒体隐藏相关的observer
        if (state.domRefs.mediaObserver) {
            state.domRefs.mediaObserver.disconnect();
            state.domRefs.mediaObserver = null;
        }
        if (state.domRefs.mediaHideTimer) {
            clearInterval(state.domRefs.mediaHideTimer);
            state.domRefs.mediaHideTimer = null;
        }
        if (state.domRefs.mediaDebounceTimer) {
            clearTimeout(state.domRefs.mediaDebounceTimer);
            state.domRefs.mediaDebounceTimer = null;
        }
    }
    
    // 隐藏编辑模式下实时预览中的媒体元素
    hideMediaInLivePreview(state) {
        if (!state?.domRefs?.originalContentEl) return;
        
        const editorEl = state.domRefs.originalContentEl;
        
        // 立即隐藏一次
        this.applyMediaHideStyles(editorEl);
        
        // 设置定时检查以应对延迟渲染的媒体元素
        if (state.domRefs.mediaHideTimer) {
            clearInterval(state.domRefs.mediaHideTimer);
        }
        state.domRefs.mediaHideTimer = setInterval(() => {
            if (!state.isActive || state.editorMode !== 'edit') {
                clearInterval(state.domRefs.mediaHideTimer);
                state.domRefs.mediaHideTimer = null;
                return;
            }
            this.applyMediaHideStyles(editorEl);
        }, 200);
        
        // 设置MutationObserver监听DOM变化（带防抖）
        if (state.domRefs.mediaObserver) {
            state.domRefs.mediaObserver.disconnect();
        }
        state.domRefs.mediaObserver = new MutationObserver(() => {
            if (state.domRefs.mediaDebounceTimer) {
                clearTimeout(state.domRefs.mediaDebounceTimer);
            }
            state.domRefs.mediaDebounceTimer = setTimeout(() => {
                this.applyMediaHideStyles(editorEl);
            }, 100);
        });
        state.domRefs.mediaObserver.observe(editorEl, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['class', 'style']
        });
    }
    
    // 对编辑器中的媒体元素应用隐藏样式
    applyMediaHideStyles(editorEl) {
        if (!editorEl) return;
        
        // 优先在CodeMirror编辑器内部查找，避免影响其他元素
        const cmEditor = editorEl.querySelector('.cm-editor') || 
                         editorEl.querySelector('.CodeMirror') ||
                         editorEl.querySelector('.cm-content') ||
                         editorEl;
        
        const mediaSelectors = [
            '.cm-image',
            '.cm-embed',
            '.internal-embed',
            '.markdown-preview-image',
            '.image-embed',
            '.embed-wrapper',
            '.media-embed',
            '.markdown-embed',
            'img',
            'video',
            'iframe',
            'span[class*="image"]',
            'span[class*="embed"]',
            'span[class*="video"]',
            'div[class*="image"]',
            'div[class*="embed"]',
            'div[class*="video"]',
            '[class*="embed"]'
        ];
        
        mediaSelectors.forEach(selector => {
            try {
                const elements = cmEditor.querySelectorAll(selector);
                elements.forEach(el => {
                    if (!el.classList.contains('bl-media-hidden')) {
                        el.classList.add('bl-media-hidden');
                        el.style.setProperty('display', 'none', 'important');
                        el.style.setProperty('visibility', 'hidden', 'important');
                        el.style.setProperty('width', '0', 'important');
                        el.style.setProperty('height', '0', 'important');
                        el.style.setProperty('max-width', '0', 'important');
                        el.style.setProperty('max-height', '0', 'important');
                        el.style.setProperty('min-width', '0', 'important');
                        el.style.setProperty('min-height', '0', 'important');
                        el.style.setProperty('overflow', 'hidden', 'important');
                        el.style.setProperty('padding', '0', 'important');
                        el.style.setProperty('margin', '0', 'important');
                        el.style.setProperty('border', 'none', 'important');
                        el.style.setProperty('opacity', '0', 'important');
                        el.style.setProperty('pointer-events', 'none', 'important');
                        el.style.setProperty('font-size', '0', 'important');
                        el.style.setProperty('line-height', '0', 'important');
                    }
                });
            } catch (e) {
                // 忽略无效选择器
            }
        });
        
        // 深度隐藏 .markdown-embed 和 .embed-wrapper 容器内的所有子元素
        const deepContainerSelectors = ['.markdown-embed', '.embed-wrapper'];
        deepContainerSelectors.forEach(containerSelector => {
            try {
                const containers = cmEditor.querySelectorAll(containerSelector);
                containers.forEach(container => {
                    // 隐藏容器本身
                    if (!container.classList.contains('bl-media-hidden')) {
                        container.classList.add('bl-media-hidden');
                        container.style.setProperty('visibility', 'hidden', 'important');
                        container.style.setProperty('opacity', '0', 'important');
                        container.style.setProperty('max-height', '0', 'important');
                        container.style.setProperty('overflow', 'hidden', 'important');
                        container.style.setProperty('font-size', '0', 'important');
                        container.style.setProperty('line-height', '0', 'important');
                    }
                    // 隐藏容器内所有子元素
                    const children = container.querySelectorAll('*');
                    children.forEach(child => {
                        if (!child.classList.contains('bl-media-hidden')) {
                            child.classList.add('bl-media-hidden');
                            child.style.setProperty('display', 'none', 'important');
                            child.style.setProperty('visibility', 'hidden', 'important');
                            child.style.setProperty('opacity', '0', 'important');
                            child.style.setProperty('width', '0', 'important');
                            child.style.setProperty('height', '0', 'important');
                            child.style.setProperty('max-width', '0', 'important');
                            child.style.setProperty('max-height', '0', 'important');
                            child.style.setProperty('overflow', 'hidden', 'important');
                            child.style.setProperty('padding', '0', 'important');
                            child.style.setProperty('margin', '0', 'important');
                            child.style.setProperty('border', 'none', 'important');
                            child.style.setProperty('font-size', '0', 'important');
                            child.style.setProperty('line-height', '0', 'important');
                        }
                    });
                });
            } catch (e) {
                // 忽略无效选择器
            }
        });
        
        // 全局只创建一次伪元素隐藏样式
        if (!document.getElementById('bl-media-pseudo-hide')) {
            const style = document.createElement('style');
            style.id = 'bl-media-pseudo-hide';
            style.textContent = `
                .bl-media-hidden::before,
                .bl-media-hidden::after {
                    display: none !important;
                    content: none !important;
                    visibility: hidden !important;
                    width: 0 !important;
                    height: 0 !important;
                    opacity: 0 !important;
                    background: none !important;
                    border: none !important;
                }
                .bl-media-hidden img {
                    display: none !important;
                    visibility: hidden !important;
                    width: 0 !important;
                    height: 0 !important;
                    opacity: 0 !important;
                }
            `;
            document.head.appendChild(style);
        }
    }
    
    // 获取当前滚动视口信息（内容坐标）
    getScrollViewport(state) {
        if (state?.editorMode === 'edit') {
            const cm = state?.originalView?.editor?.cm;
            if (!cm?.scrollDOM) return null;
            return {
                top: cm.scrollDOM.scrollTop,
                bottom: cm.scrollDOM.scrollTop + cm.scrollDOM.clientHeight
            };
        }
        const content = state?.domRefs?.documentContent;
        if (!content) return null;
        return {
            top: content.scrollTop,
            bottom: content.scrollTop + content.clientHeight
        };
    }
    
    // 获取指定媒体的锚点位置（内容坐标），按模式分发
    getAnchorRect(state, mediaIndex) {
        if (state?.editorMode === 'edit') {
            return this.getLivePreviewAnchorRect(state, mediaIndex);
        }
        return this.getPreviewAnchorRect(state, mediaIndex);
    }
    
    // 预览模式：读取不可见锚点 DOM 位置
    getPreviewAnchorRect(state, mediaIndex) {
        const anchors = state?.domRefs?.mediaAnchors;
        const content = state?.domRefs?.documentContent;
        if (!anchors || !content) return null;
        
        // 没有渲染出锚点时不参与滚动联动（无法定位）
        if (anchors.size === 0) return null;
        
        const el = anchors.get(mediaIndex);
        if (!el) {
            // 无正文锚点（frontmatter/属性媒体）→ 视为文档顶部
            return { top: 0, bottom: 0 };
        }
        
        const elRect = el.getBoundingClientRect();
        const contentRect = content.getBoundingClientRect();
        const top = elRect.top - contentRect.top + content.scrollTop;
        return { top: top, bottom: top + elRect.height };
    }
    
    // 实时预览（编辑）模式：通过 CodeMirror 行坐标计算锚点位置
    getLivePreviewAnchorRect(state, mediaIndex) {
        const cm = state?.originalView?.editor?.cm;
        if (!cm) return null;
        if (cm.state.doc.lines === 0) return null;
        
        const item = state?.mediaContent?.[mediaIndex];
        const lineNum = (item && item.lineIndex !== undefined && item.lineIndex >= 0) ? item.lineIndex + 1 : 1;
        const doc = cm.state.doc;
        const line = doc.line(Math.min(lineNum, doc.lines));
        const block = cm.lineBlockAt(line.from);
        return { top: block.top, bottom: block.bottom };
    }
    
    // 滚动联动：根据视口位置与滚动方向切换左栏媒体
    syncMediaWithScroll(state) {
        if (!state?.isActive || !state.mediaContent || state.mediaContent.length === 0) return;
        
        const viewport = this.getScrollViewport(state);
        if (!viewport) return;
        
        // 更新滚动方向
        if (state.lastScrollTop !== null) {
            if (viewport.top > state.lastScrollTop) {
                state.scrollDirection = 'down';
            } else if (viewport.top < state.lastScrollTop) {
                state.scrollDirection = 'up';
            }
        }
        state.lastScrollTop = viewport.top;
        
        const n = state.mediaContent.length;
        let newIndex = state.currentMediaIndex;
        
        if (state.scrollDirection === 'down') {
            // 向下滚动：显示"第一个锚点尚未滚出视口顶部"的媒体（即将到达的下一个）
            newIndex = n - 1;
            let foundAny = false;
            for (let i = 0; i < n; i++) {
                const rect = this.getAnchorRect(state, i);
                if (!rect) continue;
                foundAny = true;
                if (rect.bottom >= viewport.top) {
                    newIndex = i;
                    break;
                }
            }
            if (!foundAny) return;
        } else {
            // 向上滚动：显示"最后一个锚点仍在视口底部之上"的媒体（回退到上一个）
            newIndex = 0;
            let foundAny = false;
            for (let i = n - 1; i >= 0; i--) {
                const rect = this.getAnchorRect(state, i);
                if (!rect) continue;
                foundAny = true;
                if (rect.top <= viewport.bottom) {
                    newIndex = i;
                    break;
                }
            }
            if (!foundAny) return;
        }
        
        if (newIndex !== state.currentMediaIndex) {
            state.currentMediaIndex = newIndex;
            this.loadCurrentMedia(state);
        }
    }

    setupLinkHandlers(state) {
        // 移除旧的监听器
        if (state?.domRefs?.documentContent) {
            state.domRefs.documentContent.removeEventListener('click', this.linkClickHandler);
        }
        
        // 添加新的监听器到整个容器，确保在编辑模式下也能工作
        const container = state?.domRefs?.container;
        if (container) {
            container.removeEventListener('click', this.linkClickHandler);
        }
        
        // 创建通用的链接点击处理函数
        this.linkClickHandler = (e) => {
            const target = e.target;
            const link = target.closest('a');
            
            if (link) {
                const href = link.getAttribute('href') || link.getAttribute('data-href');
                
                // 只处理时间戳链接，其他链接让Obsidian使用默认方式打开
                if (href && href.startsWith('#t')) {
                    e.preventDefault();
                    e.stopPropagation();
                    
                    // 解析时间戳
                    const timestamp = parseFloat(href.substring(2));
                    if (!isNaN(timestamp) && state.videoElement) {
                        // 跳转到对应视频位置
                        state.videoElement.currentTime = timestamp;
                        new Notice(`跳转到 ${this.formatTime(timestamp)}`);
                    }
                    return false;
                }
                
                // 移除对内部链接的处理，让Obsidian使用默认方式打开
            }
        };
        
        // 添加监听器到预览模式的documentContent
        if (state?.domRefs?.documentContent) {
            state.domRefs.documentContent.addEventListener('click', this.linkClickHandler, true);
        }
        
        // 添加监听器到整个容器，确保在编辑模式下也能工作
        if (container) {
            container.addEventListener('click', this.linkClickHandler, true);
        }
        
        // 额外添加到window，确保所有点击都能被捕获
        window.removeEventListener('click', this.globalLinkClickHandler);
        this.globalLinkClickHandler = (e) => {
            this.linkClickHandler.call(this, e);
        };
        window.addEventListener('click', this.globalLinkClickHandler, true);
    }

    openDocumentInNewTab(filePath, anchor = null) {
        try {
            const targetFile = this.app.vault.getAbstractFileByPath(filePath);
            if (targetFile && targetFile instanceof TFile) {
                const leaf = this.app.workspace.getLeaf(true);
                leaf.openFile(targetFile).then(() => {
                    if (anchor && leaf.view instanceof MarkdownView) {
                        setTimeout(() => {
                            this.jumpToAnchor(leaf.view, anchor);
                        }, 300);
                    }
                });
            } else {
                new Notice(`无法找到文件: ${filePath}`);
            }
        } catch (error) {
            console.error('在新标签页中打开文档失败:', error);
            new Notice('打开文档失败: ' + error.message);
        }
    }

    isInternalLink(href) {
        if (!href) return false;
        
        const externalProtocols = [
            'http://', 'https://', 'ftp://', 'file://',
            'mailto:', 'tel:', 'javascript:', 'data:',
            'obsidian://'
        ];
        
        for (const protocol of externalProtocols) {
            if (href.toLowerCase().startsWith(protocol)) {
                return false;
            }
        }
        
        return true;
    }

    isSpecialLink(href) {
        if (!href) return false;
        
        const specialPatterns = [
            /^obsidian:\/\//i,
            /^app:\/\//i,
            /\.canvas$/i,
            /\.db$/i,
            /\.sql$/i,
            /\.csv$/i,
            /\.json$/i,
            /\.xml$/i,
            /\.yaml$/i,
            /\.yml$/i,
            /^#.*database/i,
            /^#.*table/i,
            /^\[\[.*\.canvas\]\]/i,
            /^\[\[.*\.db\]\]/i,
            /^dataview/i,
            /^query/i
        ];
        
        return specialPatterns.some(pattern => pattern.test(href));
    }

    async handleInternalLink(linkPath, state) {
        try {
            const [filePath, anchor] = linkPath.split('#');
            
            let targetFile;
            
            if (filePath === '' || filePath === state.currentFile) {
                targetFile = this.app.vault.getAbstractFileByPath(state.currentFile);
            } else {
                targetFile = this.app.metadataCache.getFirstLinkpathDest(
                    filePath, 
                    state.currentFile
                );
            }
            
            if (targetFile && targetFile instanceof TFile) {
                const leaf = this.app.workspace.getLeaf(true);
                await leaf.openFile(targetFile);
                
                if (anchor) {
                    setTimeout(() => {
                        this.jumpToAnchor(leaf.view, anchor);
                    }, 300);
                }
            } else {
                new Notice(`无法找到文件: ${filePath}`);
            }
        } catch (error) {
            console.error('处理内部链接失败:', error);
            new Notice('打开链接失败: ' + error.message);
        }
    }

    async handleLinkClickOptimized(link, event, state) {
        const href = link.getAttribute('href') || link.getAttribute('data-href');
        
        if (!href) return;
        
        if (this.isSpecialLink(href)) {
            if (event.preventDefault) event.preventDefault();
            if (event.stopPropagation) event.stopPropagation();
            if (event.stopImmediatePropagation) event.stopImmediatePropagation();
            
            link.setAttribute('data-handled', 'true');
            
            setTimeout(() => {
                this.handleSpecialLinkInNewTab(href, state);
            }, 10);
            
            return false;
        }
        // 移除对内部链接的处理，让Obsidian使用默认方式打开
    }

    async handleSpecialLinkInNewTab(linkPath, state) {
        try {
            const leaf = this.app.workspace.getLeaf(true);
            
            const filePath = this.extractFilePathFromLink(linkPath);
            
            if (filePath) {
                const targetFile = this.app.metadataCache.getFirstLinkpathDest(
                    filePath, 
                    state.currentFile
                );
                
                if (targetFile && targetFile instanceof TFile) {
                    await leaf.openFile(targetFile);
                    
                    const anchor = this.extractAnchorFromLink(linkPath);
                    if (anchor) {
                        setTimeout(() => {
                            this.jumpToAnchor(leaf.view, anchor);
                        }, 300);
                    }
                    
                    return leaf;
                }
            }
            
            this.openUnknownLink(linkPath, false);
            
            return null;
        } catch (error) {
            console.error('处理特殊链接失败:', error);
            new Notice('打开链接失败: ' + error.message);
            return null;
        }
    }

    extractFilePathFromLink(linkPath) {
        if (!linkPath) return null;
        
        if (linkPath.startsWith('obsidian://open?file=')) {
            try {
                const url = new URL(linkPath);
                return decodeURIComponent(url.searchParams.get('file') || '');
            } catch (e) {
                return null;
            }
        } else if (linkPath.startsWith('[[') && linkPath.endsWith(']]')) {
            const inner = linkPath.slice(2, -2);
            const parts = inner.split('#');
            return parts[0].trim();
        } else if (linkPath.includes('.md')) {
            const parts = linkPath.split('#');
            return parts[0].trim();
        }
        
        return null;
    }

    extractAnchorFromLink(linkPath) {
        if (!linkPath) return null;
        
        if (linkPath.includes('#')) {
            const parts = linkPath.split('#');
            return parts.slice(1).join('#');
        }
        return null;
    }

    async jumpToAnchor(view, anchor) {
        if (!view || !(view instanceof MarkdownView)) {
            return false;
        }

        try {
            await new Promise(resolve => setTimeout(resolve, 500));
            
            const mode = view.getMode();
            
            if (mode === 'preview') {
                return await this.jumpInPreviewMode(view, anchor);
            } else if (mode === 'source') {
                return await this.jumpInSourceMode(view, anchor);
            }
            
            return false;
        } catch (error) {
            console.error('跳转锚点失败:', error);
            return false;
        }
    }

    async jumpInPreviewMode(view, anchor) {
        try {
            const previewEl = view.previewMode.containerEl;
            
            let targetElement = previewEl.querySelector(`#${CSS.escape(anchor)}`);
            
            if (!targetElement) {
                const headings = previewEl.querySelectorAll('h1, h2, h3, h4, h5, h6');
                for (const heading of headings) {
                    const headingText = heading.textContent.trim();
                    const possibleIds = [
                        headingText.toLowerCase().replace(/\s+/g, '-').replace(/[^\w\-]/g, ''),
                        encodeURIComponent(headingText),
                        headingText
                    ];
                    
                    for (const id of possibleIds) {
                        if (id === anchor) {
                            targetElement = heading;
                            break;
                        }
                    }
                    if (targetElement) break;
                }
            }
            
            if (targetElement) {
                targetElement.scrollIntoView({ 
                    behavior: 'smooth', 
                    block: 'center' 
                });
                
                this.highlightElement(targetElement);
                
                return true;
            }
            
            return false;
        } catch (error) {
            console.error('预览模式跳转失败:', error);
            return false;
        }
    }

    async jumpInSourceMode(view, anchor) {
        try {
            const editor = view.editor;
            const content = editor.getValue();
            const lines = content.split('\n');
            
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i].trim();
                
                if (line.startsWith('#')) {
                    const headingText = line.replace(/^#+\s+/, '').trim();
                    
                    const possibleMatches = [
                        headingText,
                        headingText.toLowerCase().replace(/\s+/g, '-'),
                        encodeURIComponent(headingText)
                    ];
                    
                    if (possibleMatches.some(match => match === anchor)) {
                        editor.setCursor({ line: i, ch: 0 });
                        
                        editor.scrollIntoView({ 
                            from: { line: Math.max(0, i - 3), ch: 0 }, 
                            to: { line: i + 3, ch: 0 } 
                        });
                        
                        return true;
                    }
                }
            }
            
            return false;
        } catch (error) {
            console.error('源码模式跳转失败:', error);
            return false;
        }
    }

    highlightElement(element) {
        const originalBackground = element.style.backgroundColor;
        const originalTransition = element.style.transition;
        
        element.style.backgroundColor = 'var(--interactive-accent)';
        element.style.transition = 'background-color 0.5s ease';
        
        setTimeout(() => {
            element.style.backgroundColor = originalBackground;
            setTimeout(() => {
                element.style.transition = originalTransition;
            }, 500);
        }, 1500);
    }

    openUnknownLink(linkPath, useSplit) {
        try {
            const tempLink = document.createElement('a');
            tempLink.href = linkPath;
            tempLink.style.display = 'none';
            tempLink.target = useSplit ? '_self' : '_blank';
            document.body.appendChild(tempLink);
            
            tempLink.click();
            
            setTimeout(() => {
                document.body.removeChild(tempLink);
            }, 100);
        } catch (error) {
            console.error('无法打开链接:', error);
            new Notice('无法打开链接');
        }
    }

    saveOriginalState(activeView, state) {
        const preview = activeView.contentEl.querySelector('.markdown-preview-view');
        if (preview) {
            state.originalState = {
                display: preview.style.display,
                content: preview.innerHTML
            };
            preview.style.display = 'none';
        }
    }

    // 初始化编辑器自动保存功能
    initEditorAutoSave(state, activeView) {
        // 依赖Obsidian的自动保存机制，不需要手动处理自动保存
        console.log('initEditorAutoSave调用，但已移除以依赖Obsidian自动保存');
    }
    
    restoreOriginalView(activeView, state) {
        if (!activeView || !state) return;
        
        console.log('=== 进入 restoreOriginalView 函数 ===');
        console.log('activeView:', activeView);
        console.log('state:', state);
        
        // 将原始编辑器容器恢复到原位置
        if (state.domRefs?.originalContentEl) {
            // 检查原始编辑器容器是否已经在activeView.containerEl中
            if (state.domRefs.originalContentEl.parentElement !== activeView.containerEl) {
                // 将原始编辑器容器恢复到activeView.containerEl
                activeView.containerEl.appendChild(state.domRefs.originalContentEl);
            }
            
            // 确保原始编辑器容器可见
            state.domRefs.originalContentEl.style.display = '';
        }
        
        console.log('=== 退出 restoreOriginalView 函数 ===');
    }

    async hideVideoLearningView(activeView, state) {
        if (!state) {
            state = this.getCurrentViewState();
        }
        
        if (!state) return;
        
        console.log('=== 进入 hideVideoLearningView 函数 ===');
        console.log('当前 state.currentFile:', state.currentFile);
        
        // 依赖Obsidian的自动保存机制，不需要手动保存
        
        // 先恢复原始视图，再清理资源
        this.restoreOriginalView(activeView, state);
        this.cleanupView(state);
        
        new Notice('已关闭视频学习模式');
        console.log('=== 退出 hideVideoLearningView 函数 ===');
    }

    cleanupView(state) {
        if (!state) return;

        // 清理滚动联动监听
        this.teardownScrollSync(state);
        
        // 清理双击事件监听器
        if (state.doubleClickHandler && state.domRefs?.documentColumn) {
            state.domRefs.documentColumn.removeEventListener('dblclick', state.doubleClickHandler);
            state.doubleClickHandler = null;
        }
        
        // 清理双击提示
        if (state.domRefs?.doubleClickHint) {
            state.domRefs.doubleClickHint.remove();
            state.domRefs.doubleClickHint = null;
        }
        
        // 清理视频元素
        if (state.videoElement) {
            state.videoElement.pause();
            state.videoElement.src = '';
            state.videoElement.load();
            state.videoElement = null;
        }
        
        // 清理自定义控制
        if (state.customControls?.container) {
            state.customControls.container.remove();
            state.customControls = null;
        }
        
        // 清理视频统计
        if (state.videoStats) {
            state.videoStats.remove();
            state.videoStats = null;
        }
        
        // 清理截图展示区
        if (state.domRefs.screenshotGallery) {
            state.domRefs.screenshotGallery.remove();
        }
        
        // 清理容器
        if (state.domRefs.container) {
            state.domRefs.container.remove();
        }
        
        // 重置状态
        state.domRefs = {
            container: null,
            mediaColumn: null,
            documentColumn: null,
            mediaContainer: null,
            documentContent: null,
            mediaControls: null,
            pageInfo: null,
            screenshotGallery: null,
            galleryThumbnails: null,
            originalContentEl: null,
            mediaAnchors: null,
            scrollTarget: null,
            scrollHandler: null
        };
        state.originalState = null;
        state.isActive = false;
        state.videoElement = null;
        state.mediaContent = [];
        state.documentContent = '';


        state.currentMediaIndex = 0;
        state.editorMode = 'preview';
        state.lastScrollTop = null;
        state.scrollDirection = 'down';
        state.resizeObserver = null; // 确保重置
    }

    onunload() {
        this._disposed = true;
        if (this.initTimer) {
            clearTimeout(this.initTimer);
            this.initTimer = null;
        }
        
        if (this.originalOnClick) {
            window.onclick = this.originalOnClick;
        }
        
        for (const [filePath, state] of this.viewStates) {
            this.cleanupView(state);
        }
        this.viewStates.clear();
        this.activeFile = null;
        
        console.log('视频学习插件卸载');
    }
}

class VideoLearningSettingTab extends PluginSettingTab {
    constructor(app, plugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    display() {
        const {containerEl} = this;
        containerEl.empty();

        containerEl.createEl('h2', {text: '视频学习插件设置'});

        const basicSection = containerEl.createDiv();
        basicSection.createEl('h3', {text: '基本设置'});

        new Setting(basicSection)
            .setName('启用默认模式')
            .setDesc('启用后，打开文档时将自动使用视频学习模式')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.enableByDefault)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.enableByDefault = value;
                        await this.plugin.saveSettings();
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        const extractSection = containerEl.createDiv();
        extractSection.createEl('h3', {text: '媒体提取设置'});

        new Setting(extractSection)
            .setName('自动提取视频')
            .setDesc('启用后，自动从文档中提取视频链接')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.extractVideoFromContent)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.extractVideoFromContent = value;
                        await this.plugin.saveSettings();
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        new Setting(extractSection)
            .setName('自动提取图片')
            .setDesc('启用后，自动从文档中提取图片链接')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.extractImagesFromContent)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.extractImagesFromContent = value;
                        await this.plugin.saveSettings();
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        new Setting(extractSection)
            .setName('视频文件扩展名')
            .setDesc('支持的视频文件扩展名（逗号分隔）')
            .addText(text => text
                .setPlaceholder('mp4,webm,ogv,mov')
                .setValue(this.plugin.settings.videoExtensions)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.videoExtensions = value;
                        await this.plugin.saveSettings();
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        new Setting(extractSection)
            .setName('图片文件扩展名')
            .setDesc('支持的图片文件扩展名（逗号分隔）')
            .addText(text => text
                .setPlaceholder('jpg,jpeg,png,gif')
                .setValue(this.plugin.settings.imageExtensions)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.imageExtensions = value;
                        await this.plugin.saveSettings();
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));



        const onlineSection = containerEl.createDiv();
        onlineSection.createEl('h3', {text: '网络视频设置'});

        new Setting(onlineSection)
            .setName('支持在线视频')
            .setDesc('启用后，支持YouTube、B站等在线视频的嵌入播放')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.supportOnlineVideo)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.supportOnlineVideo = value;
                        await this.plugin.saveSettings();
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        new Setting(onlineSection)
            .setName('在线视频域名')
            .setDesc('支持的在线视频网站域名（逗号分隔）')
            .addText(text => text
                .setPlaceholder('youtube.com,youtu.be,vimeo.com,bilibili.com')
                .setValue(this.plugin.settings.onlineVideoDomains)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.onlineVideoDomains = value;
                        await this.plugin.saveSettings();
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        const controlSection = containerEl.createDiv();
        controlSection.createEl('h3', {text: '视频控制设置'});

        new Setting(controlSection)
            .setName('自动播放')
            .setDesc('启用后，视频将自动开始播放')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.videoAutoPlay)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.videoAutoPlay = value;
                        await this.plugin.saveSettings();
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        new Setting(controlSection)
            .setName('循环播放')
            .setDesc('启用后，视频播放结束后将自动重新开始')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.videoLoop)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.videoLoop = value;
                        await this.plugin.saveSettings();
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        new Setting(controlSection)
            .setName('默认音量')
            .setDesc('视频的默认音量（0-100）')
            .addSlider(slider => slider
                .setLimits(0, 100, 5)
                .setValue(this.plugin.settings.videoVolume * 100)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.videoVolume = value / 100;
                        await this.plugin.saveSettings();
                        const state = this.plugin.getCurrentViewState();
                        if (state && state.isActive && state.videoElement) {
                            state.videoElement.volume = value / 100;
                        }
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        new Setting(controlSection)
            .setName('默认播放速度')
            .setDesc('设置视频的默认播放速度')
            .addSlider(slider => slider
                .setLimits(0.25, 4.0, 0.25)
                .setValue(this.plugin.settings.playbackSpeed)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.playbackSpeed = value;
                        await this.plugin.saveSettings();
                        const state = this.plugin.getCurrentViewState();
                        if (state && state.isActive && state.videoElement) {
                            state.videoElement.playbackRate = value;
                        }
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        new Setting(controlSection)
            .setName('键盘快捷键')
            .setDesc('启用键盘快捷键控制视频')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.keyboardShortcuts)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.keyboardShortcuts = value;
                        await this.plugin.saveSettings();
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        new Setting(controlSection)
            .setName('启用截图功能')
            .setDesc('允许截取视频当前画面')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.screenshotEnabled)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.screenshotEnabled = value;
                        await this.plugin.saveSettings();
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        new Setting(controlSection)
            .setName('截图保存文件夹')
            .setDesc('截图保存的文件夹名称')
            .addText(text => text
                .setPlaceholder('视频截图')
                .setValue(this.plugin.settings.screenshotFolder)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.screenshotFolder = value || '视频截图';
                        await this.plugin.saveSettings();
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        new Setting(controlSection)
            .setName('显示视频统计')
            .setDesc('在视频右上角显示技术统计信息')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.showVideoStats)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.showVideoStats = value;
                        await this.plugin.saveSettings();
                        const state = this.plugin.getCurrentViewState();
                        if (state && state.isActive && state.videoElement) {
                            if (value && !state.videoStats) {
                                this.plugin.showVideoStats(state, state.videoElement);
                            } else if (!value && state.videoStats) {
                                state.videoStats.remove();
                                state.videoStats = null;
                            }
                        }
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        new Setting(controlSection)
            .setName('画中画支持')
            .setDesc('启用画中画模式支持')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.pictureInPicture)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.pictureInPicture = value;
                        await this.plugin.saveSettings();
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        new Setting(controlSection)
            .setName('帧跳转时间')
            .setDesc('每帧的跳转时间（秒），默认1/30秒')
            .addText(text => text
                .setPlaceholder('0.033')
                .setValue(String(this.plugin.settings.frameStep))
                .onChange(async (value) => {
                    try {
                        const frameStep = parseFloat(value) || 1/30;
                        this.plugin.settings.frameStep = frameStep;
                        await this.plugin.saveSettings();
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        // ======================== 截图功能设置 ========================
        const screenshotSection = containerEl.createDiv();
        screenshotSection.createEl('h3', {text: '截图功能设置'});



        new Setting(screenshotSection)
            .setName('自动插入到文档')
            .setDesc('截图后自动插入到文档光标位置')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.screenshotAutoInsert)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.screenshotAutoInsert = value;
                        await this.plugin.saveSettings();
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));


        // ======================== 杂志界面设置 ========================
        const magazineSection = containerEl.createDiv();
        magazineSection.createEl('h3', {text: '杂志界面设置'});

        new Setting(magazineSection)
            .setName('期刊主题色')
            .setDesc('杂志风格强调色，用于标题编号、装饰线与高亮')
            .addDropdown(dropdown => dropdown
                .addOption('sepia', '棕褐 · 复古纸墨')
                .addOption('navy', '墨蓝 · 学术沉稳')
                .addOption('wine', '酒红 · 经典编辑风')
                .addOption('inherit', '跟随 Obsidian 强调色')
                .setValue(this.plugin.settings.magazineAccent || 'sepia')
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.magazineAccent = value;
                        await this.plugin.saveSettings();
                        // 遍历所有已激活视图容器应用主题色（兜底）
                        this.plugin.applyMagazineAccent(null);
                        new Notice('主题色已切换为：' + value);
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        // ======================== 编辑器设置 ========================
        const editorSection = containerEl.createDiv();
        editorSection.createEl('h3', {text: '编辑器设置'});

        new Setting(editorSection)
            .setName('默认编辑器模式')
            .setDesc('设置文档区域的默认显示模式')
            .addDropdown(dropdown => dropdown
                .addOption('preview', '预览模式')
                .addOption('edit', '编辑模式')
                .setValue(this.plugin.settings.editorMode)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.editorMode = value;
                        await this.plugin.saveSettings();
                        const state = this.plugin.getCurrentViewState();
                        if (state && state.isActive) {
                            this.plugin.setEditorMode(state, value);
                        }
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        new Setting(editorSection)
            .setName('自动保存间隔')
            .setDesc('自动保存文档的间隔时间（毫秒，0表示禁用）')
            .addText(text => text
                .setPlaceholder('3000')
                .setValue(String(this.plugin.settings.autoSaveInterval))
                .onChange(async (value) => {
                    try {
                        const interval = parseInt(value) || 0;
                        this.plugin.settings.autoSaveInterval = Math.max(0, interval);
                        await this.plugin.saveSettings();
                        const state = this.plugin.getCurrentViewState();
                        if (state && state.isActive) {
                            this.plugin.stopAutoSave(state);
                            this.plugin.startAutoSave(state);
                        }
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));



        new Setting(editorSection)
            .setName('启用拼写检查')
            .setDesc('在编辑器中启用拼写检查')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.enableSpellCheck)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.enableSpellCheck = value;
                        await this.plugin.saveSettings();
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        new Setting(editorSection)
            .setName('启用实时预览')
            .setDesc('在分屏模式下实时更新预览')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.enableLivePreview)
                .onChange(async (value) => {
                    try {
                        this.plugin.settings.enableLivePreview = value;
                        await this.plugin.saveSettings();
                    } catch (error) {
                        console.error('保存设置失败:', error);
                        new Notice('保存失败: ' + error.message);
                    }
                }));

        const usageSection = containerEl.createDiv();
        usageSection.createEl('h3', {text: '使用说明'});
        
        const usageText = usageSection.createDiv();
        usageText.innerHTML = `
            <div style="background: var(--background-secondary); padding: 15px; border-radius: 8px; line-height: 1.6;">
                <p><strong>视频学习插件使用说明：</strong></p>
                
                <p><strong>🎯 核心功能</strong></p>
                <ul style="margin: 10px 0; padding-left: 20px;">
                    <li>左栏播放视频或显示图片，右栏显示文档内容</li>
                    <li>自动从文档中提取第一个媒体内容</li>
                    <li>支持本地视频、图片和在线视频</li>
                    <li>截图功能：保存截图到"${this.plugin.settings.screenshotFolder}"文件夹并插入文档</li>
                    <li>截图时间戳：点击时间戳可精确跳转到对应视频位置</li>
                    <li>编辑器：两种模式（预览、编辑），双击文档区域切换</li>
                    <li>范围循环播放：通过右键菜单直观设置视频循环范围</li>
                </ul>
                
                <p><strong>🎬 视频控制功能</strong></p>
                <ul style="margin: 10px 0; padding-left: 20px;">
                    <li><strong>播放/暂停</strong>：控制视频播放</li>
                    <li><strong>帧级控制</strong>：精确前进/后退一帧或多帧（${this.plugin.settings.frameStep}秒/帧）</li>
                    <li><strong>循环播放</strong>：支持普通循环和范围循环两种模式</li>
                    <li><strong>范围循环</strong>：右键视频设置循环起始点和结束点，实现精准片段循环</li>
                    <li><strong>音量控制</strong>：滑块调节音量，支持静音快速切换</li>
                    <li><strong>播放速度</strong>：0.25x-4.0x多级可调</li>
                    <li><strong>截图</strong>：保存截图并自动插入文档，包含可点击的时间戳</li>
                    <li><strong>画中画</strong>：浮动窗口播放视频，不影响文档编辑</li>
                    <li><strong>全屏</strong>：全屏观看视频，提升沉浸体验</li>
                </ul>
                
                <p><strong>✏️ 编辑器功能</strong></p>
                <ul style="margin: 10px 0; padding-left: 20px;">
                    <li><strong>双模式切换</strong>：预览模式查看渲染效果，编辑模式修改内容</li>
                    <li><strong>原生体验</strong>：使用Obsidian内置编辑器，保持一致的编辑习惯</li>
                    <li><strong>自动保存</strong>：定期自动保存文档内容，防止数据丢失</li>
                    <li><strong>快捷键支持</strong>：Ctrl+S保存、Ctrl+Z撤销、Ctrl+Y重做等常用快捷键</li>
                    <li><strong>时间戳交互</strong>：点击文档中的任何时间戳，视频会自动跳转到对应位置</li>
                </ul>
                
                <p><strong>⌨️ 键盘快捷键</strong></p>
                <ul style="margin: 10px 0; padding-left: 20px;">
                    <li><kbd>空格</kbd> 或 <kbd>K</kbd>：播放/暂停视频</li>
                    <li><kbd>←</kbd>：后退一帧</li>
                    <li><kbd>→</kbd>：前进一帧</li>
                    <li><kbd>Shift+←</kbd>：后退30帧</li>
                    <li><kbd>Shift+→</kbd>：前进30帧</li>
                    <li><kbd>F</kbd>：全屏切换</li>
                    <li><kbd>Ctrl+T</kbd>：画中画模式</li>
                    <li><kbd>Ctrl+S</kbd>：截图并插入文档</li>
                    <li><kbd>L</kbd>：切换循环模式（普通循环 ↔ 范围循环）</li>
                    <li><kbd>M</kbd>：静音切换</li>
                    <li><kbd>↑</kbd>：音量增加</li>
                    <li><kbd>↓</kbd>：音量减少</li>
                    <li><kbd>[</kbd>：降低播放速度</li>
                    <li><kbd>]</kbd>：提高播放速度</li>
                    <li><kbd>Ctrl+Shift+E</kbd>：切换编辑器模式</li>
                </ul>
                
                <p><strong>🖱️ 鼠标操作</strong></p>
                <ul style="margin: 10px 0; padding-left: 20px;">
                    <li><strong>双击文档区域</strong>：快速切换预览/编辑模式</li>
                    <li><strong>视频区域右键点击</strong>：打开视频控制右键菜单</li>
                    <li><strong>点击文档时间戳</strong>：视频自动跳转到对应时间点</li>
                    <li><strong>拖动视频进度条</strong>：快速定位视频位置</li>
                    <li><strong>点击截图时间戳</strong>：跳转到截图时的视频位置</li>
                </ul>
                
                <p><strong>🎥 视频右键菜单</strong></p>
                <ul style="margin: 10px 0; padding-left: 20px;">
                    <li><strong>设置循环起始点</strong>：将当前视频位置设为循环开始</li>
                    <li><strong>设置循环结束点</strong>：将当前视频位置设为循环结束</li>
                    <li><strong>显示当前循环范围</strong>：查看已设置的循环区间</li>
                    <li><strong>开启/关闭范围循环</strong>：切换范围循环状态</li>
                    <li><strong>重置循环范围</strong>：将循环范围恢复为整个视频</li>
                </ul>
                
                <p><strong>⚙️ 设置说明</strong></p>
                <ul style="margin: 10px 0; padding-left: 20px;">
                    <li>所有设置实时生效，无需重启插件</li>
                    <li>可自定义媒体列宽度，适应不同屏幕尺寸</li>
                    <li>帧跳转时间可调整（默认0.033秒，约1/30帧）</li>
                    <li>支持自定义媒体文件扩展名，扩展支持格式</li>
                    <li>可配置截图保存路径和命名规则</li>
                    <li>支持开启/关闭在线视频自动播放</li>
                </ul>
                
                <p><strong>💡 使用提示</strong></p>
                <ul style="margin: 10px 0; padding-left: 20px;">
                    <li>建议使用范围循环功能来反复观看学习难点片段</li>
                    <li>截图时自动生成的时间戳可用于快速定位重要内容</li>
                    <li>在编辑模式下也可以点击时间戳进行视频跳转</li>
                    <li>调整播放速度可以适应不同学习节奏</li>
                    <li>使用画中画模式可以一边看视频一边做笔记</li>
                </ul>
            </div>
        `;
    }
}

module.exports = VideoLearningPlugin;

       
