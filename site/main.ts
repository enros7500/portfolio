import { afterNextRender, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { COPY, Language } from './i18n';
import { ScrollJourney } from './scroll-journey';
import { StepNavigation } from './step-navigation';
import { CopyTransition } from './copy-transition';
import { PerspectiveGrid } from './perspective-grid';
import { JourneyGuide } from './journey-guide';
import { ProjectVisualDirective } from './project-visual';
import { NameHoverDirective } from './name-hover';

// A reload restarts the journey before the browser can restore its old position.
// Initial visits to a section URL still retain their requested fragment.
const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
if (navigation?.type === 'reload') {
  history.scrollRestoration = 'manual';
  history.replaceState(history.state, '', location.pathname + location.search + '#profile');
  window.scrollTo({ top: 0, behavior: 'instant' });
}

@Component({
  selector: 'demo-root',
  imports: [ProjectVisualDirective, NameHoverDirective],
  template: `
    @if (booting()) {
      <section class="boot" [attr.aria-label]="t().bootLabel">
        <div class="boot-window" aria-hidden="true">
          <div class="boot-lines" [style.transform]="'translateY(' + (-step() * 30) + 'px)'">
            @for (line of t().lines; track $index) {
              <div class="boot-line"
                [style.opacity]="$index > step() ? 0 : 1 - (step() - $index) * 0.22">
                {{ line }} <span>{{ $index < step() ? 'ok' : spinner() }}</span>
              </div>
            }
          </div>
        </div>
        <button class="skip" (click)="finishBoot(true)">{{ t().skip }} &rarr;</button>
      </section>
    }
    @if (!booting()) {
      <canvas class="perspective-grid" aria-hidden="true"></canvas>
    }
    <header class="site-header" [class.ready]="!booting()" [inert]="booting()">
      <a class="brand" href="#profile">Enrique Imbernón<span class="dot">.</span></a>
      @if (!booting()) {
        <nav class="journey-nav" [attr.aria-label]="t().navigation" [attr.data-progress]="progress()">
          @for (stage of t().stages; track $index) {
            <div class="nav-chapter">
              <a [href]="'#' + stageIds[$index]" [attr.aria-current]="activeStage() === $index ? 'step' : null">
                <span class="nav-segment" aria-hidden="true"><span class="nav-fill" [style.transform]="'scaleX(' + chapterProgress()[$index] + ')'"></span></span><span class="nav-number">0{{ $index + 1 }}</span>
                <span class="nav-label" data-copy>{{ stage }}</span>
                @if ($index === 2 && activeStage() === 2) {
                  <span class="nav-project-count">{{ activeProject() + 1 }}/{{ t().projects.length }}</span>
                }
              </a>
            </div>
          }
        </nav>
      }
      <div class="header-tools">
        @if (!booting() && activeStage() !== stageIds.length - 1) {
          <button class="grid-pause-header" type="button" [attr.aria-label]="t().pauseGrid" [attr.aria-pressed]="gridPaused()" [title]="gridPaused() ? t().resumeGrid : t().pauseGrid" (click)="toggleGrid()">
            <span aria-hidden="true">{{ gridPaused() ? '▶' : 'Ⅱ' }}</span>
          </button>
        }
        <div class="language-switch" role="group" [attr.aria-label]="t().language">
          <span class="language-label" data-copy>{{ t().language }}</span>
          <button lang="en" aria-label="English" [attr.aria-pressed]="language() === 'en'" (click)="setLanguage('en')">EN</button>
          <button lang="es" aria-label="Español" [attr.aria-pressed]="language() === 'es'" (click)="setLanguage('es')">ES</button>
        </div>
      </div>
      <span class="journey-progress" aria-hidden="true"></span>
    </header>
    <main id="profile" class="workspace" [class.ready]="!booting()" [class.motion-enabled]="!reducedMotion()" [inert]="booting()">
      <div class="journey">
        <svg class="journey-guide" aria-hidden="true">
          <path class="guide-course guide-line" fill="none"></path>
          <path class="guide-course guide-tail" fill="none"></path>
          <g class="guide-head">
            <path class="guide-exhaust" d="M-2 -16 L0 -35 L2 -16Z" fill="currentColor"></path>
            <path class="guide-sparks" d="M-5 -19V-25 M5 -19V-25" fill="none" stroke="currentColor"></path>
            <image class="guide-body" href="lightcycle/top.webp" x="-7" y="-19" width="14" height="38" preserveAspectRatio="xMidYMid meet"></image>
          </g>
        </svg>
        <div class="hero">
          <aside class="rail identity" [attr.aria-label]="t().profile">
            <div class="identity-content">
              <div class="rail-label"><span data-copy>{{ t().profile }}</span><span>EI / 01</span></div>
              <section class="panel reveal-target">
                <span class="hud-frame" aria-hidden="true"></span>
                <p class="eyebrow" data-copy>{{ t().engineering }}</p>
                <h1 id="identity-title" tabindex="-1" data-terminal nameHover>Enrique<br>Imbernón<span class="dot">.</span></h1>
                <p class="role" data-copy>{{ t().role }}</p>
                <p class="description" data-copy>{{ t().description }}</p>
                <nav class="contact-actions" [attr.aria-label]="t().contactLabel">
                  <a class="contact-primary" href="mailto:e.imbernonp@gmail.com"><svg class="contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" focusable="false"><rect x="3" y="5" width="18" height="14" rx="1"></rect><path d="m3 6 9 7 9-7"></path></svg><span>{{ t().contact }}</span></a>
                  <a href="https://www.linkedin.com/in/eimbernon/" target="_blank" rel="noopener noreferrer"><svg class="contact-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M5 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM3 9h4v12H3V9Zm7 0h4v1.6c.7-1.1 1.8-1.9 3.5-1.9 3 0 3.5 2 3.5 4.7V21h-4v-6.7c0-1.4-.1-2.5-1.6-2.5-1.6 0-1.4 1.3-1.4 2.5V21h-4V9Z"></path></svg><span>LinkedIn</span><span aria-hidden="true">↗</span></a>
                  <a href="https://github.com/enros7500" target="_blank" rel="noopener noreferrer"><svg class="contact-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M12 2C6.48 2 2 6.58 2 12.25c0 4.53 2.87 8.37 6.84 9.73.5.1.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.36 1.12 2.94.86.09-.67.35-1.12.63-1.38-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.7 0 0 .84-.28 2.75 1.05a9.36 9.36 0 0 1 5 0c1.91-1.33 2.75-1.05 2.75-1.05.55 1.4.2 2.44.1 2.7.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.8-4.57 5.06.36.32.68.94.68 1.92 0 1.39-.01 2.5-.01 2.85 0 .27.18.6.69.49A10.03 10.03 0 0 0 22 12.25C22 6.58 17.52 2 12 2Z"></path></svg><span>GitHub</span><span aria-hidden="true">↗</span></a>
                  <a class="cv-download" [href]="'downloads/enrique-imbernon-cv-' + language() + '.pdf'" [attr.download]="'Enrique-Imbernon-CV-' + language().toUpperCase() + '.pdf'" [attr.aria-label]="t().downloadCv" [attr.title]="t().downloadCv"><svg class="contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" focusable="false"><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8Z M14 3v5h5 M12 11v7 m-3-3 3 3 3-3" /></svg><span>CV</span><span class="cv-language" aria-hidden="true">{{ language().toUpperCase() }}</span></a>
                </nav>
                <div class="rule"></div>
                <dl>
                  <div><dt data-copy>{{ t().base }}</dt><dd data-copy>{{ t().country }}</dd></div>
                  <div><dt data-copy>{{ t().focus }}</dt><dd data-copy>{{ t().focusValue }}</dd></div>
                </dl>
              </section>
              <div class="rail-footer" data-copy><span class="status-dot"></span> {{ t().ready }}</div>
            </div>
          </aside>

          <section class="rail overview stage" data-stage="0" aria-labelledby="focus-title" [class.is-active]="activeStage() === 0">
            <div class="rail-label"><span data-copy>{{ t().overview }}</span><span>01 / 0{{ stageIds.length }}</span></div>
            <div class="panel reveal-target">
              <span class="hud-frame" aria-hidden="true"></span>
              <p class="eyebrow" data-copy>{{ t().stages[0] }}</p>
              <h2 id="focus-title" data-copy>{{ t().areasLabel }}</h2>
              <ul class="areas" data-copy>
                @for (area of t().areas; track $index) {
                  <li><span>0{{ $index + 1 }}</span><span class="area-name">{{ area }}</span></li>
                }
              </ul>
            </div>
          </section>
        </div>
        <section id="experience" class="chapter stage stepped-chapter" data-stage="1" aria-labelledby="experience-title" [class.is-active]="activeStage() === 1">
          <div class="chapter-heading">
            <div class="rail-label"><span>{{ t().stages[1] }}</span><span>02 / 0{{ stageIds.length }}</span></div>
            <p class="eyebrow">{{ t().professionalPractice }}</p>
            <h2 id="experience-title">{{ t().stages[1] }}<span class="index">{{ activeExperience() + 1 }} / {{ t().experience.length }}</span></h2>
          </div>
          <ol class="experience vertical-steps">
            @for (area of t().experience; track $index) {
              <li class="content-step" [id]="'experience-' + ($index + 1)" [attr.data-substep]="$index" [class.current-step]="activeExperience() === $index">
                <article class="step-card reveal-target">
                  <span class="hud-frame" aria-hidden="true"></span>
                  <span class="timeline-index">0{{ $index + 1 }} / 0{{ t().experience.length }}</span>
                  <h3 data-copy>{{ area.title }}</h3>
                  <p class="experience-role" data-copy>{{ area.description.split('. ')[0] }}</p>
                  <p class="description" data-copy>{{ area.summary }}</p>
                  <ul class="experience-details" [attr.aria-label]="t().experienceDetails">
                    @for (detail of area.highlights; track $index) {
                      <li class="experience-detail" data-copy>
                        <span class="detail-label">{{ detail.label }} ·</span> {{ detail.value }}
                      </li>
                    }
                  </ul>
                  <a class="step-next" [href]="$index < t().experience.length - 1 ? '#experience-' + ($index + 2) : '#projects'">{{ $index < t().experience.length - 1 ? t().nextExperience : t().toProjects }} <span aria-hidden="true">↓</span></a>
                </article>
              </li>
            }
          </ol>
        </section>
        <section id="projects" class="chapter stage stepped-chapter" data-stage="2" aria-labelledby="projects-title" [class.is-active]="activeStage() === 2">
          <div class="chapter-heading">
            <div class="rail-label"><span>{{ t().stages[2] }}</span><span>03 / 0{{ stageIds.length }}</span></div>
            <p class="eyebrow">{{ t().selectedWork }}</p>
            <h2 id="projects-title">{{ t().projectsTitle }}<span class="index">{{ activeProject() + 1 }} / {{ t().projects.length }}</span></h2>
          </div>
          <div class="project-scene">
            <ol class="projects vertical-steps">
              @for (project of t().projects; track $index) {
                <li class="content-step" [id]="'projects-' + ($index + 1)" [attr.data-substep]="$index" [class.current-step]="activeProject() === $index" [class.project-active]="activeStage() === 2 && activeProject() === $index" [attr.aria-current]="activeStage() === 2 && activeProject() === $index ? 'step' : null">
                  <article class="step-card project-card reveal-target">
                    <span class="hud-frame" aria-hidden="true"></span>
                    <div class="project-copy">
                      <div class="project-signal"><span class="project-signal-label"><span class="signal-diamond" aria-hidden="true"></span>{{ activeStage() === 2 && activeProject() === $index ? t().activeProject : t().projectLabel }}</span><span>0{{ $index + 1 }} / 0{{ t().projects.length }}</span></div>
                      <p class="project-kind" data-copy>{{ project.kind }}</p>
                      <h3 data-copy>{{ project.name }}</h3>
                      <p class="description" data-copy>{{ project.description }}</p>
                      <p class="project-stack" data-copy>{{ project.stack }}</p>
                      @if (project.link) {
                        <p class="project-links">
                          <a href="{{ project.link }}" target="_blank" rel="noopener noreferrer">GitHub <span aria-hidden="true">↗</span></a>
                          @if (project.demo) {
                            <a class="demo-live" href="{{ project.demo }}" target="_blank" rel="noopener noreferrer"><span class="live-dot" aria-hidden="true"></span>{{ t().demoLabel }} <span aria-hidden="true">↗</span></a>
                          }
                        </p>
                      }
                      <a class="step-next" [href]="$index < t().projects.length - 1 ? '#projects-' + ($index + 2) : '#stack'">{{ $index < t().projects.length - 1 ? t().nextProject : t().toStack }} <span aria-hidden="true">↓</span></a>
                    </div>
                    <figure class="project-visual" projectVisual [attr.aria-label]="t().visualLabel">
                      <figcaption><span>{{ t().visualLabel }}</span><span>0{{ $index + 1 }}</span></figcaption>
                      @switch ($index) {
                        @case (0) {
                          <div class="upgrade-diagram">
                            @for (version of [18, 22]; track version) {
                              <div class="version-node" [class.version-target]="version === 22">
                                <svg class="wire-object" viewBox="0 0 140 144" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                                  <path class="wire-depth" d="M12 30 30 12H128V114L110 132 M30 12V114H128 M12 132 30 114 M12 30H110L128 12 M110 30V132" />
                                  <path class="wire-mesh" d="M12 55H110L128 37 M12 81H110L128 63 M12 107H110L128 89 M36 30V132 M61 30V132 M86 30V132" />
                                  <path class="wire-edge" d="M12 30H110V132H12Z M12 41V30H23 M99 132H110V121" />
                                </svg>
                                <span>ANGULAR</span><strong>{{ version }}</strong>
                              </div>
                            @if (version === 18) {
                              <div class="diagram-connector" aria-hidden="true"><svg viewBox="0 0 56 24" focusable="false"><path d="M2 12H52 M44 4 52 12 44 20 M2 8V16 M10 9V15" /></svg></div>
                            }
                            }
                          </div>
                          <p class="visual-detail">{{ t().visualDetails[0][0] }}</p>
                        }
                        @case (1) {
                          <div class="release-diagram">
                            <div class="repo-nodes">
                              @for (repo of ['REPO A', 'REPO B', 'REPO C']; track repo) {
                                <span><svg class="wire-object" viewBox="0 0 100 64" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="wire-depth" d="M2 14 14 2H98V48L86 60 M14 2V48H98 M2 60 14 48 M86 14 98 2" /><path class="wire-mesh" d="M2 37H86 M44 14V60" /><path class="wire-edge" d="M2 14H86V60H2Z" /></svg>{{ repo }}</span>
                              }
                            </div>
                            <div class="release-path" aria-hidden="true"><svg viewBox="0 0 300 54" preserveAspectRatio="none" focusable="false"><path d="M3 0V22H297V0 M150 0V50 M145 45 150 50 155 45" /><path class="wire-junction" d="m150 17 5 5-5 5-5-5Z" /></svg></div>
                            <div class="pipeline-node"><svg class="wire-object" viewBox="0 0 240 72" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="wire-depth" d="M2 14 14 2H238V56L226 68 M14 2V56H238 M2 68 14 56 M226 14 238 2" /><path class="wire-mesh" d="M22 14V68 M206 14V68" /><path class="wire-edge" d="M2 14H226V68H2Z" /></svg>{{ t().visualDetails[1][0] }}</div>
                            <span class="pipeline-arrow" aria-hidden="true">↓</span>
                            <div class="pipeline-result">{{ t().visualDetails[1][1] }}</div>
                          </div>
                        }
                        @default {
                          <div class="oss-diagram">
                            @if (project.shot && project.demo) {
                              <a class="oss-shot-link" href="{{ project.demo }}" target="_blank" rel="noopener noreferrer" [attr.aria-label]="project.name + ' — ' + t().demoLabel">
                                <span class="oss-window">
                                  <span class="oss-titlebar" aria-hidden="true"><i></i><i></i><i></i></span>
                                  <img class="oss-shot" [src]="project.shot.src" [alt]="project.shot.alt" loading="lazy" decoding="async" [attr.width]="project.shot.w" [attr.height]="project.shot.h">
                                  <span class="oss-open-hint">{{ t().openDemoHint }} <span aria-hidden="true">↗</span></span>
                                </span>
                              </a>
                            } @else {
                              <div class="oss-window">
                                <span class="oss-titlebar" aria-hidden="true"><i></i><i></i><i></i></span>
                                @if (project.shot) {
                                  <img class="oss-shot" [src]="project.shot.src" [alt]="project.shot.alt" loading="lazy" decoding="async" [attr.width]="project.shot.w" [attr.height]="project.shot.h">
                                } @else if (project.terminal) {
                                  <pre class="oss-terminal">{{ project.terminal.join('\n') }}</pre>
                                }
                              </div>
                            }
                            @if (project.tags) {
                              <div class="oss-meta">
                                <span class="oss-tag">{{ project.tags[0] }}</span>
                                <span class="oss-tag-sep" aria-hidden="true">·</span>
                                <span class="oss-tag">{{ project.tags[1] }}</span>
                              </div>
                            }
                          </div>
                        }
                      }
                      @if ($index < 2) {
                        <p class="visual-caption">{{ t().visualCaption }}</p>
                      }
                    </figure>
                  </article>
                </li>
              }
            </ol>
          </div>
        </section>
        <section id="stack" class="chapter stage" data-stage="3" tabindex="-1" aria-labelledby="stack-title" [class.is-active]="activeStage() === 3">
          <div class="rail-label"><span data-copy>{{ t().stages[3] }}</span><span>04 / 0{{ stageIds.length }}</span></div>
          <div class="panel stack-panel reveal-target">
            <span class="hud-frame" aria-hidden="true"></span>
            <p class="eyebrow" data-copy>{{ t().stack }}</p>
            <h2 id="stack-title" data-copy>{{ t().tools }}</h2>
            <ul class="stack-groups">
              @for (group of t().stackGroups; track $index) {
                <li class="stack-group">
                  <h3 data-copy>{{ group.title }}</h3>
                  <ul class="stack-tools">
                    @for (tool of group.tools; track tool) {
                      <li>{{ tool }}</li>
                    }
                  </ul>
                  <p class="stack-context" data-copy>{{ group.context }}</p>
                </li>
              }
            </ul>
            <a class="step-next" href="#contact">{{ t().toContact }} <span aria-hidden="true">↓</span></a>
          </div>
        </section>
        <section id="contact" class="chapter stage" data-stage="4" tabindex="-1" aria-labelledby="contact-title" [class.is-active]="activeStage() === 4">
          <div class="rail-label"><span data-copy>{{ t().stages[4] }}</span><span>05 / 0{{ stageIds.length }}</span></div>
          <div class="contact-closing">
            <p class="eyebrow">{{ t().contactLabel }}</p>
            <h2 id="contact-title">{{ t().contactTitle }}</h2>
            <p class="description">{{ t().contactDescription }}</p>
            <div class="contact-destination">
            <a class="contact-email" href="mailto:e.imbernonp@gmail.com"><svg class="contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" focusable="false"><rect x="3" y="5" width="18" height="14" rx="1"></rect><path d="m3 6 9 7 9-7"></path></svg><span class="contact-email-text">e.imbernonp&#64;gmail.com<span class="contact-underline" aria-hidden="true"></span></span></a>
            </div>
            <nav class="contact-actions" [attr.aria-label]="t().contactLabel">
              <a href="https://www.linkedin.com/in/eimbernon/" target="_blank" rel="noopener noreferrer"><svg class="contact-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M5 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM3 9h4v12H3V9Zm7 0h4v1.6c.7-1.1 1.8-1.9 3.5-1.9 3 0 3.5 2 3.5 4.7V21h-4v-6.7c0-1.4-.1-2.5-1.6-2.5-1.6 0-1.4 1.3-1.4 2.5V21h-4V9Z"></path></svg><span>LinkedIn</span><span aria-hidden="true">↗</span></a>
              <a href="https://github.com/enros7500" target="_blank" rel="noopener noreferrer"><svg class="contact-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M12 2C6.48 2 2 6.58 2 12.25c0 4.53 2.87 8.37 6.84 9.73.5.1.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.36 1.12 2.94.86.09-.67.35-1.12.63-1.38-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.7 0 0 .84-.28 2.75 1.05a9.36 9.36 0 0 1 5 0c1.91-1.33 2.75-1.05 2.75-1.05.55 1.4.2 2.44.1 2.7.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.8-4.57 5.06.36.32.68.94.68 1.92 0 1.39-.01 2.5-.01 2.85 0 .27.18.6.69.49A10.03 10.03 0 0 0 22 12.25C22 6.58 17.52 2 12 2Z"></path></svg><span>GitHub</span><span aria-hidden="true">↗</span></a>
              <a class="cv-download" [href]="'downloads/enrique-imbernon-cv-' + language() + '.pdf'" [attr.download]="'Enrique-Imbernon-CV-' + language().toUpperCase() + '.pdf'" [attr.aria-label]="t().downloadCv" [attr.title]="t().downloadCv"><svg class="contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" focusable="false"><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8Z M14 3v5h5 M12 11v7 m-3-3 3 3 3-3" /></svg><span>CV</span><span class="cv-language" aria-hidden="true">{{ language().toUpperCase() }}</span></a>
            </nav>
          </div>
          <div class="closing-meta">
          <button class="replay" (click)="startBoot(true)">↻ <span data-copy>{{ t().replay }}</span></button>
          @if (!booting() && activeStage() === stageIds.length - 1) {
            <button class="grid-pause grid-pause-inline" [attr.aria-pressed]="gridPaused()" (click)="toggleGrid()">{{ gridPaused() ? t().resumeGrid : t().pauseGrid }}</button>
          }
          <p class="model-credit"><a href="lightcycle/CREDITS.txt">Light Cycle · MartinsUpitis · CC BY 4.0</a></p>
          <div class="rail-footer" data-terminal>ENRIQUE IMBERNÓN <span>© {{ year }}</span></div>
          </div>
        </section>
      </div>
      @if (!booting()) {
        <a class="explore-journey" href="#experience" [class.is-hidden]="!atJourneyStart()" [inert]="!atJourneyStart()" [attr.aria-hidden]="atJourneyStart() ? null : 'true'">
          <span>{{ t().scrollHint }}</span>
          <svg class="explore-arrow" width="16" height="24" viewBox="0 0 16 24" fill="none" stroke="currentColor" stroke-width="1.25" aria-hidden="true"><path d="M8 2v18M3 15l5 5 5-5" /></svg>
        </a>
      }
    </main>
    @if (!booting() && activeStage() !== stageIds.length - 1) {
      <button class="grid-pause grid-pause-floating" [attr.aria-pressed]="gridPaused()" (click)="toggleGrid()">{{ gridPaused() ? t().resumeGrid : t().pauseGrid }}</button>
    }
  `,
})
class App {
  readonly language = signal<Language>('en');
  readonly t = computed(() => COPY[this.language()]);
  readonly booting = signal(true);
  readonly step = signal(0);
  readonly spinner = signal('-');
  readonly reducedMotion = signal(false);
  readonly gridPaused = signal(false);
  readonly activeStage = signal(0);
  readonly atJourneyStart = signal(true);
  readonly progress = signal(0);
  readonly activeProject = signal(0);
  readonly activeExperience = signal(0);
  readonly stageIds = ['profile', 'experience', 'projects', 'stack', 'contact'];
  readonly chapterProgress = computed(() => this.stageIds.map((_, index) => {
    const active = this.activeStage();
    if (index < active) return 1;
    if (index > active) return 0;
    if (index === 1) return (this.activeExperience() + 1) / this.t().experience.length;
    if (index === 2) return (this.activeProject() + 1) / this.t().projects.length;
    return 1;
  }));
  readonly year = new Date().getFullYear();
  private readonly stepNavigation = new StepNavigation();
  private stepsStarted = false;
  private timer: ReturnType<typeof setInterval> | undefined;
  private renderFrame = 0;
  private perspectiveGrid?: PerspectiveGrid;
  private journeyGuide?: JourneyGuide;
  private readonly destroyRef = inject(DestroyRef);
  private readonly copyTransition = new CopyTransition();
  private readonly journey = new ScrollJourney((active, progress, experience, project) => {
    this.atJourneyStart.set(scrollY <= 8);
    this.activeExperience.set(experience);
    this.activeProject.set(project);
    if (active !== this.activeStage()) {
      const label = document.querySelector<HTMLElement>(`.journey-nav .nav-chapter:nth-child(${active + 1}) .nav-label`);
      if (label) this.copyTransition.reveal(label);
    }
    this.activeStage.set(active);
    this.progress.set(progress);
    this.journeyGuide?.draw(scrollY);

  }, target => this.copyTransition.reveal(target));

  constructor() {
    afterNextRender(() => {
      let savedLanguage: string | null = null;
      try { savedLanguage = localStorage.getItem('portfolio-language'); } catch {}
      this.setLanguage(savedLanguage === 'es' ? 'es' : 'en');
      const motion = matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion.set(motion.matches);
      const onMotionChange = () => {
        this.reducedMotion.set(motion.matches);
        if (motion.matches) this.copyTransition.cancel();
        if (motion.matches && this.booting()) this.finishBoot(true);
      };
      motion.addEventListener('change', onMotionChange);
      this.destroyRef.onDestroy(() => motion.removeEventListener('change', onMotionChange));
      let seenAt = 0;
      // The boot greets a device at most once every 30 days; the replay button covers the rest.
      try { seenAt = Number(localStorage.getItem('portfolio-boot')) || 0; } catch {}
      if (Date.now() - seenAt < 30 * 24 * 60 * 60 * 1000 || motion.matches) {
        this.finishBoot();
      } else {
        this.startBoot();
      }
    });
    this.destroyRef.onDestroy(() => {
      clearInterval(this.timer);
      cancelAnimationFrame(this.renderFrame);
      this.journey.destroy();
      this.stepNavigation.destroy();
      this.perspectiveGrid?.destroy();
      this.journeyGuide?.destroy();
      this.copyTransition.cancel();
    });
  }

  toggleGrid(): void {
    this.gridPaused.update(paused => !paused);
    this.perspectiveGrid?.setPaused(this.gridPaused());
  }

  setLanguage(language: Language): void {
    const animate = language !== this.language() && !this.booting() && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (language !== this.language()) this.copyTransition.cancel();
    this.language.set(language);
    document.documentElement.lang = language;
    document.title = `Enrique Imbernón | ${this.t().title}`;
    document.querySelector<HTMLMetaElement>('meta[name="description"]')?.setAttribute('content', this.t().metaDescription);
    try { localStorage.setItem('portfolio-language', language); } catch {}
    if (animate) this.copyTransition.play();
  }

  startBoot(replay = false): void {
    this.stepNavigation.destroy();
    this.stepsStarted = false;
    this.copyTransition.cancel();
    this.perspectiveGrid?.destroy();
    this.perspectiveGrid = undefined;
    this.journeyGuide?.destroy();
    this.journeyGuide = undefined;
    clearInterval(this.timer);
    cancelAnimationFrame(this.renderFrame);
    if (replay) history.replaceState(history.state, '', location.pathname + location.search + '#profile');
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.finishBoot(true);
      return;
    }
    this.step.set(0);
    this.spinner.set('-');
    this.booting.set(true);
    const started = performance.now();
    const frames = ['-', '\\', '|', '/'];
    this.timer = setInterval(() => {
      const elapsed = performance.now() - started;
      this.spinner.set(frames[Math.floor(elapsed / 90) % frames.length]);
      this.step.set(Math.min(Math.floor(elapsed / 420), this.t().lines.length - 1));
      if (elapsed >= 2200) this.finishBoot(true);
    }, 60);
  }

  finishBoot(moveFocus = false): void {
    clearInterval(this.timer);
    this.booting.set(false);
    try { localStorage.setItem('portfolio-boot', String(Date.now())); } catch {}
    cancelAnimationFrame(this.renderFrame);
    this.renderFrame = requestAnimationFrame(() => {
      if (this.destroyRef.destroyed || this.booting()) return;
      this.perspectiveGrid?.destroy();
      this.journeyGuide?.destroy();
      this.perspectiveGrid = new PerspectiveGrid(document.querySelector<HTMLCanvasElement>('.perspective-grid')!);
      this.perspectiveGrid.setPaused(this.gridPaused());
      this.journeyGuide = new JourneyGuide(document.querySelector<SVGSVGElement>('.journey-guide')!, document.querySelector<HTMLElement>('.journey')!);
      this.journey.start();
      if (!this.stepsStarted) { this.stepNavigation.start(); this.stepsStarted = true; }
      if (moveFocus) {
        const anchor = document.getElementById(location.hash.slice(1));
        const focusTarget = anchor?.hasAttribute('tabindex') ? anchor : document.getElementById('identity-title');
        focusTarget?.focus({ preventScroll: true });
      }
    });
  }
}

bootstrapApplication(App).catch(console.error);
