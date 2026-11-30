import {chapters as digitalChapters,questions as digitalQuestions} from './bank.js';
import {physicsCourse} from './bank-physics.js';
import {softwareCourse} from './bank-software.js';
import {probabilityCourse} from './bank-probability.js';
import {databaseCourse} from './bank-database.js';
import {physicsB1Course} from './bank-physics-b1.js';
import {engineeringEconomyCourse} from './bank-engineering-economy.js';
import {aiIntroCourse} from './bank-ai-intro.js';
import {xiTheoryCourse} from './bank-xi-theory.js';
export const courseBanks={
 physics:physicsCourse,
 software:softwareCourse,
 probability:probabilityCourse,
 database:databaseCourse,
 'physics-b1':physicsB1Course,
 'engineering-economy':engineeringEconomyCourse,
 'ai-intro':aiIntroCourse,
 'xi-theory':xiTheoryCourse,
  "network": {
    "chapters": [
      {
        "id": 1,
        "name": "计算机网络概述",
        "sub": "发送时延与传播时延",
        "priority": "重点",
        "focus": "发送时延与传播时延",
        "note": "先独立作答，再对照解析核对关键条件与推导。",
        "sections": []
      },
      {
        "id": 3,
        "name": "传输层",
        "sub": "TCP序号与累积确认",
        "priority": "重点",
        "focus": "TCP序号与累积确认",
        "note": "先独立作答，再对照解析核对关键条件与推导。",
        "sections": []
      },
      {
        "id": 5,
        "name": "链路层",
        "sub": "滑动窗口与链路利用率",
        "priority": "重点",
        "focus": "滑动窗口与链路利用率",
        "note": "先独立作答，再对照解析核对关键条件与推导。",
        "sections": []
      }
    ],
    "questions": [
      {
        "id": "1-01",
        "chapter": 1,
        "type": "single",
        "title": "链路扩容",
        "topic": "链路扩容",
        "stem": "一条点到点链路长200 km，信号传播速度2×10⁸ m/s，发送速率10 Mb/s。忽略排队与处理时延，一份长度1000 B的分组从首比特开始发送到末比特到达接收端需要1.8 ms。若只将发送速率提高到100 Mb/s，该时间变为（ ）。",
        "priority": "重点",
        "difficulty": "基础",
        "points": 2,
        "revision": 1,
        "explanation": "C。传播时延200000/(2×10⁸)=1 ms不变，发送时延8000/10⁸=0.08 ms，合计1.08 ms。A把两种时延同时缩小；B漏传播；D认为扩容无效果。考查区分链路速率与传播速度，非套一个公式即可。",
        "source": {
          "book": "当前课程知识体系 · 独立编写",
          "ppt": "计算机网络课程课件"
        },
        "options": [
          "0.18 ms",
          "0.8 ms",
          "1.08 ms",
          "1.8 ms"
        ],
        "answer": 2
      },
      {
        "id": "3-01",
        "chapter": 3,
        "type": "fill",
        "title": "确认号与重传",
        "topic": "确认号与重传",
        "stem": "甲向乙发送三个连续TCP数据段，首段序号为1200，三段数据长度依次为300 B、200 B、100 B，均不含SYN或FIN。乙按序收到第一段，第二段丢失，第三段已缓存。乙发送累积确认，且不考虑其他交互。第三段到达后乙发出的确认号为____；第二段重传并被收到后，确认号为____。",
        "priority": "重点",
        "difficulty": "基础",
        "points": 4,
        "revision": 1,
        "explanation": "1500；1800。累积确认号指向下一个缺失字节；收到乱序第三段不能跨过空洞确认。重传补洞后连同已缓存数据一起推进。考查序号区间、乱序缓存和累积确认关系，不依赖用户以前作答。",
        "source": {
          "book": "当前课程知识体系 · 独立编写",
          "ppt": "计算机网络课程课件"
        },
        "answers": [
          [
            "1500"
          ],
          [
            "1800"
          ]
        ]
      },
      {
        "id": "5-01",
        "chapter": 5,
        "type": "short",
        "title": "链路利用率",
        "topic": "链路利用率",
        "stem": "全双工点到点链路的发送速率为2 Mb/s，单向传播时延为10 ms。发送方使用连续发送滑动窗口协议，每帧总长1000 B，确认帧传输时间、处理时延及差错均忽略。发送方收到首帧确认后可立即发送新帧。\n\n（1）停止等待时利用率是多少？（2）使发送方能够持续发送而不因等待首帧确认停顿，窗口至少包含多少帧？说明依据。",
        "priority": "重点",
        "difficulty": "进阶",
        "points": 6,
        "revision": 1,
        "explanation": "T帧=8000/(2×10⁶)=4 ms；首帧开始发送至确认返回需4+20=24 ms。停止等待U=4/24=1/6≈16.7%；连续发送要求W×4≥24，因此最小W=6。不是仅用传播往返时间20/4得5。\n评分建议6分：发送时间1，确认返回周期1，利用率2，窗口条件与取整2。计入帧总长，未额外加入首部；单向时延与RTT分开。",
        "source": {
          "book": "当前课程知识体系 · 独立编写",
          "ppt": "计算机网络课程课件"
        },
        "model": "T帧=8000/(2×10⁶)=4 ms；首帧开始发送至确认返回需4+20=24 ms。停止等待U=4/24=1/6≈16.7%；连续发送要求W×4≥24，因此最小W=6。不是仅用传播往返时间20/4得5。\n评分建议6分：发送时间1，确认返回周期1，利用率2，窗口条件与取整2。计入帧总长，未额外加入首部；单向时延与RTT分开。",
        "rubric": [
          "发送一帧需4 ms（1分）",
          "确认返回周期为24 ms（1分），停止等待利用率为1/6（2分）",
          "列出4W≥24，取最小整数W=6（2分）"
        ]
      }
    ]
  },
  "structures": {
    "chapters": [
      {
        "id": 2,
        "name": "线性表",
        "sub": "顺序表操作与链表删除",
        "priority": "重点",
        "focus": "顺序表操作与链表删除",
        "note": "先独立作答，再对照解析核对关键条件与推导。",
        "sections": []
      },
      {
        "id": 6,
        "name": "树和二叉树",
        "sub": "遍历序列与结构约束",
        "priority": "重点",
        "focus": "遍历序列与结构约束",
        "note": "先独立作答，再对照解析核对关键条件与推导。",
        "sections": []
      }
    ],
    "questions": [
      {
        "id": "2-01",
        "chapter": 2,
        "type": "single",
        "title": "连续插入的位置",
        "topic": "连续插入的位置",
        "stem": "顺序表初始为(10,20,30,40)，容量足够。插入位置从1编号，位置i表示在当前第i个元素前插入，位置为当前表长+1表示尾插。依次执行ListInsert(L,2,50)和ListInsert(L,4,60)。只统计为腾出位置而移动已有元素的次数，不计新元素写入。总移动次数为（ ）。",
        "priority": "重点",
        "difficulty": "基础",
        "points": 2,
        "revision": 1,
        "explanation": "B。第一次移20、30、40共3次，表变为(10,50,20,30,40)；第二次在当前位置4插入，移30、40共2次。考查操作后状态与位置语义，不把第二次位置解释为原表位置。",
        "source": {
          "book": "当前课程知识体系 · 独立编写",
          "ppt": "数据结构课程课件"
        },
        "options": [
          "4",
          "5",
          "6",
          "7"
        ],
        "answer": 1
      },
      {
        "id": "6-01",
        "chapter": 6,
        "type": "fill",
        "title": "遍历序列与结构约束",
        "topic": "孩子位置与遍历条件",
        "stem": "某二叉树共有5个结点，标识互不相同，先序遍历为A、B、D、C、E，后序遍历为D、B、E、C、A。根结点A有____个孩子；满足上述两种遍历序列的不同二叉树共有____种（左右孩子的位置不同视为不同的树）。",
        "priority": "重点",
        "difficulty": "基础",
        "points": 4,
        "revision": 2,
        "explanation": "根为A。先序的第一个子树根B在后序中结束于B，因此该子树为B、D；另一子树为C、E，A有两个孩子。B和C各仅有一个孩子，D可为B的左或右孩子，E可为C的左或右孩子，互相独立，共2×2＝4种。两种遍历并未唯一确定整棵树。",
        "source": {
          "book": "当前课程知识体系 · 独立编写",
          "ppt": "数据结构课程课件"
        },
        "answers": [
          [
            "2"
          ],
          [
            "4"
          ]
        ]
      },
      {
        "id": "2-02",
        "chapter": 2,
        "type": "short",
        "title": "链表删除的边界",
        "topic": "链表删除的边界",
        "stem": "一个带头结点的单链表使用如下代码删除所有值为x的结点：\n\n```c\nNode *p = head;\nwhile (p->next != NULL) {\n    Node *q = p->next;\n    if (q->data == x) {\n        p->next = q->next;\n        free(q);\n    }\n    p = p->next;\n}\n```\n\n假设结点由malloc分配，链表无环。请指出代码在什么情况下出错，并给出保持带头结点结构的修改。至少说明连续命中和末结点命中两种情况。",
        "priority": "重点",
        "difficulty": "进阶",
        "points": 6,
        "revision": 1,
        "explanation": "删除后应让p仍指向保留下来的前驱；只有未删除时才执行p=p->next。连续命中会因前驱提前前移漏删；删除末结点后，原代码令p=NULL，下一轮求p->next产生非法访问。修改为把p=p->next放在else分支，删除分支不移动p。\n评分建议6分：连续命中分析2，尾删空指针分析2，正确修改及前驱不变量2。不是只要求“把某一行移走”而不解释理由。",
        "source": {
          "book": "当前课程知识体系 · 独立编写",
          "ppt": "数据结构课程课件"
        },
        "model": "删除后应让p仍指向保留下来的前驱；只有未删除时才执行p=p->next。连续命中会因前驱提前前移漏删；删除末结点后，原代码令p=NULL，下一轮求p->next产生非法访问。修改为把p=p->next放在else分支，删除分支不移动p。\n评分建议6分：连续命中分析2，尾删空指针分析2，正确修改及前驱不变量2。不是只要求“把某一行移走”而不解释理由。",
        "rubric": [
          "指出连续命中时漏删（2分）",
          "指出删除尾结点后p=NULL，下一轮非法访问（2分）",
          "仅在未删除分支移动p，并说明前驱不变量（2分）"
        ]
      }
    ]
  },
  "programming": {
    "chapters": [
      {
        "id": 6,
        "name": "数组",
        "sub": "数组处理与程序补全",
        "priority": "重点",
        "focus": "数组处理与程序补全",
        "note": "先独立作答，再对照解析核对关键条件与推导。",
        "sections": []
      },
      {
        "id": 8,
        "name": "指针",
        "sub": "二维数组与行指针",
        "priority": "重点",
        "focus": "二维数组与行指针",
        "note": "先独立作答，再对照解析核对关键条件与推导。",
        "sections": []
      }
    ],
    "questions": [
      {
        "id": "6-01",
        "chapter": 6,
        "type": "single",
        "title": "部分初始化",
        "topic": "部分初始化",
        "stem": "下面程序段执行后，输出为（ ）。\n\n```c\nint a[5] = {2, 4};\nint i, s = 0;\nfor (i = 0; i < 5; ++i) {\n    if (a[i] == 0) a[i] = i;\n    s += a[i];\n}\nprintf(\"%d\", s);\n```",
        "priority": "重点",
        "difficulty": "基础",
        "points": 2,
        "revision": 1,
        "explanation": "C。数组初值为2,4,0,0,0；后三项依次改为2,3,4，总和15。考查初始化、下标和更新后的值；D对应把部分初始化误认作未初始化局部数组。",
        "source": {
          "book": "当前课程知识体系 · 独立编写",
          "ppt": "程序设计基础课堂讨论课件"
        },
        "options": [
          "6",
          "12",
          "15",
          "结果不确定"
        ],
        "answer": 2,
        "legacyIds": [
          "5-01"
        ],
        "legacyChapters": [
          5
        ]
      },
      {
        "id": "8-01",
        "chapter": 8,
        "type": "fill",
        "title": "二维数组的指针",
        "topic": "二维数组的指针",
        "stem": "```c\nint a[2][3] = {{1, 4, 7}, {2, 5, 8}};\nint (*p)[3] = a;\nprintf(\"%d %d\", *(*(p + 1) + 2), *(*p + 1));\n```\n\n输出为____。",
        "priority": "重点",
        "difficulty": "基础",
        "points": 4,
        "revision": 1,
        "explanation": "8 4。p+1跳过一整行，第二个表达式访问第0行第1列。用二维下标关系核对，不假定int具体字节数。",
        "source": {
          "book": "当前课程知识体系 · 独立编写",
          "ppt": "程序设计基础课堂讨论课件"
        },
        "answers": [
          [
            "8 4"
          ]
        ]
      },
      {
        "id": "6-02",
        "chapter": 6,
        "type": "short",
        "title": "按首次出现记录",
        "topic": "按首次出现记录",
        "stem": "给定n个整数，1≤n≤1000，整数均在-10000到10000之间。要求按原出现顺序将各个不同的数各保存一次：例如序列3,-1,3,0,-1保存为3,-1,0。下面程序已完成输入，a的容量为1000；在不排序、不使用值域下标表的条件下补全三处。\n\n```c\nint b[1000], m = 0;\nfor (int i = 0; i < n; ++i) {\n    int j;\n    for (j = 0; j < m; ++j)\n        if (____) break;       /* 空1 */\n    if (____)                 /* 空2 */\n        ____;                 /* 空3 */\n}\n```",
        "priority": "重点",
        "difficulty": "进阶",
        "points": 6,
        "revision": 1,
        "explanation": "b[j] == a[i]；j == m；b[m++] = a[i]。接受等价且满足边界的写法。m表示已保存不同值数量；j==m表示扫描完已有结果仍未匹配。全部相同输出一个值、全不同最多写1000个值、含负数与0均可处理。参考复杂度O(n²)，空间O(n)；题设规模允许。不是把找到的下标直接当成值，也不能在每次未匹配比较时立即追加。\n评分建议6分：相等判断1，穷尽条件2，追加和更新m2，说明保序去重依据1。",
        "source": {
          "book": "当前课程知识体系 · 独立编写",
          "ppt": "程序设计基础课堂讨论课件"
        },
        "model": "b[j] == a[i]；j == m；b[m++] = a[i]。接受等价且满足边界的写法。m表示已保存不同值数量；j==m表示扫描完已有结果仍未匹配。全部相同输出一个值、全不同最多写1000个值、含负数与0均可处理。参考复杂度O(n²)，空间O(n)；题设规模允许。不是把找到的下标直接当成值，也不能在每次未匹配比较时立即追加。\n评分建议6分：相等判断1，穷尽条件2，追加和更新m2，说明保序去重依据1。",
        "rubric": [
          "空1为b[j]==a[i]或等价判断（1分）",
          "空2为j==m（2分）",
          "空3追加到b[m]后使m加1（2分）",
          "说明按原顺序处理，仅追加首次出现的值（1分）"
        ],
        "legacyIds": [
          "5-02"
        ],
        "legacyChapters": [
          5
        ]
      }
    ]
  }
};
courseBanks.digital={chapters:digitalChapters,questions:digitalQuestions};
export function getCourse(id){return courseBanks[id]||{chapters:[],questions:[]};}
export function progressKey(id){return id==='digital'?'digital-logic-practice-v1':`course-practice-${id}-v1`;}
